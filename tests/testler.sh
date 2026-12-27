# Açılıştaki sınama metinlerinin beklenen puanını tarayıcının kullandığı ortamla (WASM) ölçer, data/testler.json yazar. Model ya da son katman değişince çalıştırılır, ardından train/final.py rapor.
set -e; cd "$(dirname "$0")/.."; node tests/wasm_embed.mjs data/testler_m.json data/f_testler.f32
python3 - <<'P'
import json,numpy as np,base64
T=json.load(open('data/testler_m.json')); M=json.load(open('app/model.json')); SC=np.fromfile('data/f_testler.f32.cumle.f32','<f4').reshape(-1,1536); N=json.load(open('data/f_testler.f32.sayi.json')); p=0; f=lambda x:np.frombuffer(base64.b64decode(x),'<f4'); w,sd,b=f(M['probe']['w']),f(M['probe']['sd']),M['probe']['b']; F=np.fromfile('data/f_testler.f32','<f4').reshape(len(T),-1)
for t,x,n in zip(T,F,N): mu=f(M['langs'][t['lang']]['mu']); t['s']=round(float(np.clip((x-mu)/sd,-6,6)@w+b),4); t['c']=(np.clip((SC[p:p+len(n)]-mu)/sd,-6,6)@f(M['cumle']['w'])+M['cumle']['b']).round(3).tolist(); p+=len(n); print(t['lang'],len(t['text'].split()),'sözcük',t['s'],'cümleler',t['c'])
json.dump(T,open('data/testler.json','w'),ensure_ascii=False)
P
