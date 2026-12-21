# Read-only checks of the EC2 deployment. Run from the repository root:
#   python docs/evidence/ec2_checks.py <path to the SSH private key>
import hashlib, json, socket, subprocess, sys, urllib.request, urllib.error
H='54.160.28.153'; B='http://'+H; bad=0
def ok(n,v,x=''):
    global bad; bad+=not v; print('PASS' if v else 'FAIL',n,x)
def http(p,d=None):
    r=urllib.request.Request(B+p,data=None if d is None else json.dumps(d).encode(),headers={'Content-Type':'application/json'})
    try: x=urllib.request.urlopen(r,timeout=60)
    except urllib.error.HTTPError as e: x=e
    return x.status,x.read().decode()
s=json.load(open('backend/test_payload.json')); h=json.load(open('backend/models/research/run_manifest.json'))['feature_contract']['features']
f={k:s[k] for k in h}
c,t=http('/'); ok('website',c==200 and '<app-root' in t,c)
c,t=http('/research/health'); j=json.loads(t); ok('request path Nginx > PHP > Flask',c==200 and j['status']=='ok' and len(j['models'])==4,f"{c} {j['features']} features, {len(j['models'])} models")
c,t=http('/predict',s); j=json.loads(t); ok('original prediction',c==200,f"{c} probability {j['delay_probability']:.4f} class {j['prediction']}")
for m in ('model_a_baseline','model_a_severity_weighted','model_b_baseline','model_b_severity_weighted'):
    c,t=http('/research/predict',{'model':m,'features':f}); j=json.loads(t); ok(m,c==200 and j['prediction']==int(j['delay_probability']>=j['decision_threshold']),f"{c} probability {j['delay_probability']:.4f} threshold {j['decision_threshold']:.4f} class {j['prediction']}")
c,t=http('/research/predict',{'model':'model_a_baseline','features':{**f,'ArrDelay':60}}); ok('ArrDelay rejected as a feature',c==400,f'{c} {t.strip()}')
for p,w in ((80,True),(5000,False),(8000,False)):
    k=socket.socket(); k.settimeout(5); o=k.connect_ex((H,p))==0; k.close(); ok(f'port {p} '+('open' if w else 'not reachable from outside'),o==w)
r=subprocess.run(['ssh','-i',sys.argv[1],'-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','ubuntu@'+H,"cd flight-delay && sudo docker compose ps --format '{{.Name}}: {{.Status}}' && sudo docker compose exec -T backend sh -c 'find models -type f | sort | xargs sha256sum'"],capture_output=True,text=True,stdin=subprocess.DEVNULL)
L=r.stdout.splitlines(); C=[l for l in L if l.startswith('flight-')]; M=[l.split() for l in L if '  models/' in l]
for l in C: ok('container',"(healthy)" in l,l)
ok('three containers',len(C)==3)

for g,p in M:
    ok('model file matches local copy',hashlib.sha256(open('backend/'+p,'rb').read()).hexdigest()==g,f'{g}  {p}')
ok('11 model files',len(M)==11); print('\nfailures:',bad); sys.exit(bad>0)
