# -*- coding: utf-8 -*-
"""CHK15: explicit candidate upgrade, no activation, exact protocol/text identity."""
from copy import deepcopy
import json
import pytest
from app import settings
from app.config_store import ConfigStore
from app.prompts import slot_text
from app.prompt_compatibility import build_candidate, compatibility_error, protocol_bundle
from app.tasks import TaskPrepError, parse_task_prep
from app.pipeline import RewriteInvalid, parse_rewrite_v3
from test_task_check import prep, historical
from test_rewrite_scope import rewrite


def test_custom_old_candidate_preserves_body_and_source_and_does_not_activate(tmp_path):
    store = ConfigStore(tmp_path/'config.json')
    legacy = store.accept_config()
    legacy['prompts'] = {'task_prep': '定制业务语气。tasks excluded information_gaps response_constraint',
                         'rewriter': '定制术语，ready 时输出旧独立问句。', 'smalltalk':'Hayyo 定制短句'}
    original = deepcopy(legacy)
    candidate = build_candidate(legacy)
    assert legacy == original
    assert candidate['prompts']['task_prep'].startswith(original['prompts']['task_prep'])
    assert candidate['prompts']['rewriter'].startswith(original['prompts']['rewriter'])
    assert candidate['prompts']['smalltalk'] == original['prompts']['smalltalk']
    assert candidate['protocol_bundle']['origin']['package_id'] == 'pkg-base'
    assert candidate['protocol_bundle']['origin']['prompt_sha256']['task_prep']
    assert compatibility_error(candidate) is None
    live = store.accept_config()
    store.save_draft(candidate, store.draft_rev)
    reboot = ConfigStore(store.path)
    assert reboot.test_config()['protocol_bundle'] == candidate['protocol_bundle']
    assert reboot.accept_config() == live
    assert reboot.test_config()['prompts'] == candidate['prompts']
    # An explicit candidate rollback keeps original historical identity and body.
    restored = build_candidate(original)
    assert restored['protocol_bundle']['origin'] == candidate['protocol_bundle']['origin']
    assert restored['prompts'] == candidate['prompts']


def test_old_custom_save_is_not_full_schema_or_publish_qualification(tmp_path):
    store = ConfigStore(tmp_path/'config.json')
    store.save_draft({'prompts': {'task_prep': 'tasks excluded information_gaps response_constraint'}}, 0)
    assert store.draft is not None
    before = store.accept_config()
    with pytest.raises(ValueError, match='task_prep.*协议'):
        store.publish(store.draft_rev)
    assert store.accept_config() == before
    assert store.draft is not None


@pytest.mark.parametrize('fault', ['version','text','consumer'])
def test_manifest_mismatch_rejected_without_current_identity_replacement(tmp_path,fault):
    candidate = build_candidate(ConfigStore(tmp_path/'c.json').accept_config())
    if fault=='version':candidate['protocol_bundle']['schemas']['task_prep']='task-prep-v1'
    if fault=='text':candidate['prompts']['task_prep']+='篡改'
    if fault=='consumer':candidate['protocol_bundle']['consumers']['effective_input']='effective-input-v0'
    assert compatibility_error(candidate) is not None
    store = ConfigStore(tmp_path/'other.json')
    with pytest.raises(ValueError,match='协议'):
        store.save_draft(candidate,0)
    assert store.draft is None and store.draft_rev==0


def test_defaults_and_unaffected_custom_legacy_are_not_blanket_rejected(tmp_path):
    store = ConfigStore(tmp_path/'c.json')
    assert compatibility_error(store.accept_config()) is None
    store.save_draft({'prompts':{'smalltalk':'Hayyo 自定社交语气'}},0)
    assert store.publish(1)['package_id'] != 'pkg-base'
    accepted = store.accept_config()
    assert slot_text('smalltalk',accepted)=='Hayyo 自定社交语气'
    assert accepted['protocol_bundle']['schemas']=={'task_prep':'task-prep-v2','rewriter':'rewrite-v4','recall':'recall-v1'}
    assert all(x in accepted['prompts'] for x in ('router','task_prep','rewriter','check','recall'))


def test_missing_new_output_is_not_silently_no_history():
    old = prep(); old.pop('history_requirements')
    with pytest.raises(TaskPrepError,match='missing:history_requirements'):
        parse_task_prep(json.dumps(old))
    old_rewrite= rewrite(status='ready',standalone_query='VIP',missing_context=[],query_task_ids=['T1'])
    old_rewrite.pop('query_task_ids')
    with pytest.raises(RewriteInvalid,match='missing:query_task_ids'):
        parse_rewrite_v3(json.dumps(old_rewrite),['T1'])
    current=parse_task_prep(json.dumps(historical(),ensure_ascii=False))
    assert current['history_requirements'][0]['target']['message_id']=='m-old'


def test_publish_rollback_binding_freeze_and_old_record_unknown(tmp_path):
    from app.request_ledger import config_binding
    store=ConfigStore(tmp_path/'c.json')
    source=store.accept_config(); bound=config_binding(source)
    old_record={'id':'legacy-exec','task_check':None,'config_binding':None}
    first=build_candidate(source); store.save_draft(first,0); pub=store.publish(1)
    previous=store.accept_config(); previous_binding=config_binding(previous)
    second=build_candidate(previous); second['temperature']=.3
    store.save_draft(second,1); store.publish(2)
    assert config_binding(source)==bound
    assert config_binding(previous)==previous_binding
    store.rollback(pub['package_id'])
    rollback=store.accept_config()
    assert rollback['prompts']==previous['prompts']
    assert rollback['protocol_bundle']==previous['protocol_bundle']
    assert rollback['_package_id']!=previous['_package_id']
    assert old_record=={'id':'legacy-exec','task_check':None,'config_binding':None}
    assert config_binding(rollback)['protocol_bundle_sha256']==config_binding(previous)['protocol_bundle_sha256']


def test_legacy_recall_is_upgraded_with_actual_message_and_version_protocol(tmp_path):
    legacy=ConfigStore(tmp_path/'old.json').accept_config()
    legacy['prompts']={'recall':'保留此定制历史术语。search read handoff clarify finish round_ids'}
    upgraded=build_candidate(legacy)
    assert upgraded['prompts']['recall'].startswith(legacy['prompts']['recall'])
    assert 'message_ids' in upgraded['prompts']['recall']
    assert 'version_no' in upgraded['prompts']['recall']
    assert upgraded['protocol_bundle']['schemas']['recall']=='recall-v1'
    assert upgraded['protocol_bundle']['prompt_sha256']['recall']
    broken=deepcopy(upgraded);broken['prompts']['recall']=legacy['prompts']['recall']
    assert compatibility_error(broken) is not None
