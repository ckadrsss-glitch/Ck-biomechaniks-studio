import json,sys,urllib.request,hashlib,os
D=sys.argv[1]; H={'User-Agent':'ck-studio-asset-fetch/1.0'}
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=120).read()
rec=[]
def save(e,n):
    b=g(e['url']); assert hashlib.md5(b).hexdigest()==e['md5'],n; open(os.path.join(D,n),'wb').write(b); rec.append(dict(file=n,url=e['url'],md5=e['md5'],bytes=len(b),license='CC0-1.0')); print(n,len(b))
f=json.loads(g('https://api.polyhaven.com/files/brown_photostudio_02')); save(f['hdri']['2k']['hdr'],'brown_photostudio_02_2k.hdr')
for a in ('natural_walnut_veneer','clay_plaster'):
    f=json.loads(g('https://api.polyhaven.com/files/'+a))
    for m in ('Diffuse','Rough','nor_gl'):
        if m in f: save(f[m]['2k']['jpg'],f'{a}_{m}.jpg')
        else: print('no',a,m,list(f))
json.dump(rec,open(os.path.join(D,'manifest.json'),'w'),indent=1)
