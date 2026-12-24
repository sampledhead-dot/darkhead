import json,subprocess,http.client,uuid,time,numpy as np,sys
tok=open('/tmp/ck2').read().split()[-1];H={'Cookie':'Ableton-Challenge-Response-Token='+tok}
def req(m,u,b=None,h={}):
    c=http.client.HTTPConnection('localhost',8080,timeout=300);c.request(m,u,b,{**H,**h});r=c.getresponse();return r.status,r.read()
def one(id):
    data=open(f'/tmp/cal_{id}.ablbundle','rb').read();bd=uuid.uuid4().hex
    st,b=req('POST','/api/v1/data/Sets',(f'--{bd}\r\nContent-Disposition: form-data; name="file"; filename="C {id}.ablbundle"\r\nContent-Type: application/octet-stream\r\n\r\n').encode()+data+f'\r\n--{bd}--\r\n'.encode(),{'Content-Type':'multipart/form-data; boundary='+bd})
    if b'"error":null' not in b: print(id,b.decode()[:300]);return None
    s=json.loads(req('GET','/api/v1/data/Sets')[1]);o=[x for x in s['objects'] if x['name']==f'C {id}'][0]['objectId']
    r=json.loads(req('POST',f'/api/v1/render/{o}?format=wav')[1]);c=http.client.HTTPConnection('localhost',8080,timeout=300);c.request('GET','/api/v1/render',None,{**H,'Accept':'text/event-stream'});e=c.getresponse()
    while True:
        l=e.readline().decode().strip()
        if l.startswith('data:') and json.loads(l[5:]).get('status') in('finished','failed','aborted'): break
    w=req('GET',r['href'])[1];req('DELETE','/api/v1/data/Sets/'+o)
    d=subprocess.run(['ffmpeg','-v','error','-i','-','-ac','2','-ar','44100','-f','f32le','-'],input=w,capture_output=True).stdout;return np.frombuffer(d,'f4').reshape(-1,2).mean(1)
def run(jobs):
    json.dump(jobs,open('/tmp/jobs.json','w'));subprocess.run(['node','mk.js','/tmp/jobs.json'],check=True);return {j['id']:one(j['id']) for j in jobs}
db=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
N=lambda *a:[dict(noteNumber=n,startTime=t,duration=d,velocity=v) for t,d,n,v in a]
