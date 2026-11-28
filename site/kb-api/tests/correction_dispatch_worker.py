"""Start a fresh process and consume pending jobs with an observable, local Router."""
import asyncio
import json
import os
from pathlib import Path
import sys
from datetime import datetime,timedelta


async def run():
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
    from app import main
    from app.conv_store import MysqlConvRepo,ConvStore
    from app.msg_store import MysqlMsgRepo,MsgStore
    from app.logs import LogStore
    assert main.settings.MYSQL_DATABASE.startswith('correction_test_')
    main.convs=ConvStore(MysqlConvRepo())
    main.msgs=MsgStore(MysqlMsgRepo())
    main.logs=LogStore()
    trace=Path(sys.argv[1])
    mode=sys.argv[2]
    exec_id=sys.argv[3]
    main.inputs.clock=lambda:datetime.utcnow()+timedelta(seconds=500 if mode=='late' else 0)
    class Router:
        async def route(self,original,turns,cfg,carry=None):
            with trace.open('a') as output:
                output.write(json.dumps(dict(query=original,temperature=cfg['temperature']))+'\n')
            if mode=='crash':
                os._exit(74)
            return dict(route='ack',requires_history=False,confidence=1.0,reason='synthetic acknowledgement')
    main.router=Router()
    assert exec_id in main.input_dispatch.recoverable(main.inputs)
    main.schedule_input(exec_id)
    await asyncio.gather(*list(main._EXEC_TASKS))


if __name__=='__main__':
    asyncio.run(run())
