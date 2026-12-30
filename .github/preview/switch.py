"""One bounded preview change. Never writes a site file before the gate."""
import base64, datetime, email.utils, hashlib, io, json, os, subprocess, sys, tarfile, tempfile, time, urllib.request, uuid
from pathlib import Path
R='rycoulter/LionsScorebook'
BASE='9b991b5d7aa203db4c92701fe3f674a2e2e37396'
URL='https://www.oakmontlions.com/'
API='https://api.github.com/repos/'+R
START=int(datetime.datetime.fromisoformat('2026-12-30T17:00:00+00:00').timestamp())
END=START+4*3600
IMG='assets/share/identity-v2.png'
OLD='d026a1620e3ce47ef5c0cdb387de671619ee19842c80c73a5ef9b0ba20d6d7d5'
NEW='2ff3f5ddd4a8af4ca1fb82462ff5e039775bccdeac0e39c5eb11493b02f6b0b9'
ART='1b96064ebffe9ce19e1a12303fa8a5f602be94280e3d8586e8378f95d43ceb06'
MARK='360ee91196002ff97dc4d809b10768ac34559ddff75e3f282802007540dea1a9'
SRC='assets/branding/2027/lions-head.svg'
allowed={'identity/cinema.css','.github/preview/switch.py'}
sha=lambda s:hashlib.sha256(s).hexdigest()
def check(ok):
 if not ok:raise RuntimeError('Release guard failed')
def git(*args,env=None):
 return subprocess.check_output(['git',*args],env=env).decode().strip()
def metadata(raw):
 check(sha(raw)==OLD)
 s=raw.decode()
 def field(k,v):
  nonlocal s
  key='<meta property="og:'+k+'" content="'
  check(s.count(key)==1)
  a,b=s.split(key)
  s=a+key+v+b[b.index('"'):]
 field('title','The Lions. Reimagined.')
 field('description','New identity. New website coming soon. Same Lion Pride.')
 field('image',URL+IMG)
 field('image:type','image/png')
 field('image:alt','Full-color Oakmont Lions logo on a navy background.')
 return s.encode()
def window(local,remote):
 return START<=local<END and START<=remote<END and abs(local-remote)<30
class Strict(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*a):return None
def fetch(url,api=False,post=False):
 headers={'User-Agent':'Oakmont-preview','Cache-Control':'no-cache'}
 if api:
  check(url.startswith(API+'/'))
  headers['Authorization']='Bearer '+os.environ['GH_TOKEN']
 with urllib.request.build_opener(Strict()).open(urllib.request.Request(url,headers=headers,method='POST' if post else 'GET'),timeout=15) as r:
  check(r.url==url and r.status==(201 if post else 200))
  return r.read(),r.headers
def retry(fn,tries,delay):
 for i in range(tries):
  try:return fn()
  except Exception:
   if i+1==tries:raise
   time.sleep(delay)
def clock():
 payload,h=fetch(API+'/commits/main?check='+uuid.uuid4().hex,True)
 check(json.loads(payload)['sha']==git('rev-parse','HEAD'))
 return email.utils.parsedate_to_datetime(h['Date']).timestamp()
def gate():
 check(window(time.time(),clock()))
def status():
 check(sha(Path('identity/cinema.css').read_bytes())=='8c388d04ffe6543d50d080e49b22c1096c5e8d75c763b778dd98df433ee5c077')
 head=git('rev-parse','HEAD')
 check(sha(Path(SRC).read_bytes())==MARK)
 done=Path(IMG).exists()
 check(sha(Path('index.html').read_bytes())==(NEW if done else OLD))
 if done:
  check(sha(Path(IMG).read_bytes())==ART)
  check(set(git('diff','--name-only','HEAD^','HEAD').splitlines())=={'index.html',IMG})
 parent='HEAD^' if done else 'HEAD'
 check(git('rev-parse',parent+'^')==BASE)
 check(set(git('diff','--name-only',BASE,parent).splitlines())==allowed)
 check(not git('status','--porcelain'))
 return done
def raster(archive):
 check(base64.b64encode(hashlib.sha512(archive).digest()).decode()=='FqALmHI8D4o6lk/LRWDnhw95z5eO+eAa6ORjVg09YRR7BkcM6oPHU9uyC0gtQG5vpFLvgpeU4+zEAz2H8APHNw==')
 with tempfile.TemporaryDirectory() as d:
  p=Path(d)
  (p/'package').mkdir()
  with tarfile.open(fileobj=io.BytesIO(archive),mode='r:gz') as z:
   for f in ['package/index.js','package/index_bg.wasm']:(p/f).write_bytes(z.extractfile(f).read())
  (p/'mark.svg').write_bytes(Path(SRC).read_bytes())
  (p/'render.cjs').write_bytes(Path('.github/preview/render.cjs').read_bytes())
  subprocess.run(['node','render.cjs'],check=True,cwd=d,env={k:os.environ[k] for k in ['PATH','SystemRoot','TEMP','TMP'] if k in os.environ},timeout=20)
  data=(p/'result.png').read_bytes()
  check(sha(data)==ART)
  return data
def readback():
 for f,h,mime in [('',NEW,'text/html'),(IMG,ART,'image/png')]:
  data,headers=fetch(URL+f)
  check(sha(data)==h and headers.get_content_type()==mime)
 print('Verified production HTML and image',NEW,ART)
def main():
 check(os.environ['GITHUB_REPOSITORY']==R and os.environ['GITHUB_REF']=='refs/heads/main')
 done=status()
 now=time.time()
 if os.environ.get('PREVIEW_CHECK')=='true' or not START-3600<=now<END:
  if now<START:
   check(not done and clock()<START and sha(fetch(URL)[0])==OLD)
   print('Preflight passed. Existing preview retained.')
  else: print('Window closed.')
  return
 if now<START:time.sleep(START-now+3)
 retry(gate,4,5)
 if done:
  try:readback();return
  except Exception:print('Already committed. Verify or retry Pages only.')
 else:
  check(sha(fetch(URL)[0])==OLD)
  png=raster(retry(lambda:fetch('https://registry.npmjs.org/@resvg/resvg-wasm/-/resvg-wasm-2.6.2.tgz')[0],3,5))
  html=metadata(Path('index.html').read_bytes())
  check(sha(html)==NEW)
  gate()
  with Path(IMG).open('xb') as out:out.write(png)
  Path('index.html').write_bytes(html)
  git('add','--','index.html',IMG)
  git('-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','commit','-m','Update link preview after reveal')
  check(status())
  token=base64.b64encode(('x-access-token:'+os.environ['GH_TOKEN']).encode()).decode()
  env=dict(os.environ,GIT_CONFIG_COUNT='1',GIT_CONFIG_KEY_0='http.https://github.com/.extraheader',GIT_CONFIG_VALUE_0='AUTHORIZATION: basic '+token)
  check(window(time.time(),email.utils.parsedate_to_datetime(fetch(API+'/commits/'+BASE+'?check='+uuid.uuid4().hex,True)[1]['Date']).timestamp()))
  git('push','origin','HEAD:refs/heads/main',env=env)
 def build():
  gate()
  fetch(API+'/pages/builds',True,True)
 try:retry(build,3,15)
 except Exception:print('Pages request uncertain. Verify public delivery.')
 retry(readback,25,15)
if __name__=='__main__':main()

