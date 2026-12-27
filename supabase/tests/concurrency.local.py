"""Run only after loading the synthetic fixture and migration into local concurrent_fixture.
Never connects to a remote database. Requires the disposable socket under /tmp.
"""
import subprocess,concurrent.futures,json
base=['psql','-h','/tmp/sia-pg-check/socket','-p','55439','-U','sia_test','-d','concurrent_fixture','-v','ON_ERROR_STOP=1','-At']
def query(sql):
 p=subprocess.run(base+['-c',sql],capture_output=True,text=True)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip().splitlines()[-1]
u=lambda n:f'00000000-0000-0000-0000-{n:012d}'
admin=f"set request.jwt.claim.sub='{u(1)}';set role authenticated;"
teacher=f"set request.jwt.claim.sub='{u(2)}';set role authenticated;"
period=query(admin+"select create_academic_period('CONCURRENT','Periodo de prueba concurrente',current_date+1,current_date+90)")
room=query(admin+"select create_classroom('CONCURRENT','Aula de prueba concurrente')")
revisions=[]
for subject in [u(40),u(41)]:
 blocks=json.dumps([dict(day_of_week='friday',start_time='12:00',end_time='13:00',classroom_id=room)])
 r=query(admin+f"select save_assignment_draft(null,null,0,'{subject}','{u(11)}','{u(20)}','{period}',current_date+1,'','{blocks}'::jsonb)")
 query(admin+f"select assignment_transition('{r}',1,'send','')")
 query(teacher+f"select assignment_transition('{r}',1,'accept','')")
 revisions.append(r)
def confirm(r):return subprocess.run(base+['-c',admin+f"select assignment_transition('{r}',1,'confirm','')"],capture_output=True,text=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex: results=list(ex.map(confirm,revisions))
assert sorted(r.returncode==0 for r in results)==[False,True],[(r.returncode,r.stderr) for r in results]
assert 'Solapamiento' in next(r.stderr for r in results if r.returncode)
print('PASS: dos confirmaciones simultáneas, una publicada y otra rechazada por conflicto en PostgreSQL 17.12')
print(query("select count(*) from assignment_revisions where status='confirmed' and id in ("+','.join("'"+r+"'" for r in revisions)+")"))
