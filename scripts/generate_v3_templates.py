from pathlib import Path
import json,re,copy
ROOT=Path(__file__).resolve().parents[1]; S=5/6
legacy=json.loads((ROOT/'src/legacy-scenes.json').read_text()); out=ROOT/'src/templates'; out.mkdir(exist_ok=True)
for p in out.glob('*.json'): p.unlink()
meta={
'colleague':('A solution offered before the problem has finished speaking.',['work','ai','colleagues']),
'meeting':('The important question nobody in the meeting answers.',['meetings','ai','work']),
'strategy':('Training, process and listening crossed out in favour of the shiny thing.',['strategy','transformation','ai']),
'interview':('A behavioural question answered with the name of a tool.',['hiring','ai','work']),
'pitch':('Every slide says A.I. until the last one says £250K.',['consulting','ai','pitch']),
'standup':('The stand-up where the tool gets more attention than the work.',['meetings','teams','ai']),
'onboarding':('A warm welcome to the machine that now knows the process better than anyone.',['onboarding','work','ai']),
'all-hands':('Leadership invites questions. Everybody has learnt what not to ask.',['leadership','meetings','work']),
'funding':('AI writes the bid. AI reads the bid. Nothing gets better.',['funding','ai','charities']),
'wasteland':('Efficiency reaches 100%. Everything else has gone.',['efficiency','ai','transformation']),
'facepalm':('You asked the machine to challenge you. It says you are absolutely right.',['ai','thinking','work']),
}
roles={'#c73e22':'accent','#5b8a72':'green','#c9a84c':'mustard','#1a1a1a':'ink','#4a8b8c':'teal','#efe9da':'paper','#ffffff':'white','#8a8d86':'muted'}
def role(v): return roles.get(v.lower(),v) if isinstance(v,str) else v
def slug(name):
 s=re.sub(r'^\d+\s*·\s*','',name).strip().lower(); s=s[4:] if s.startswith('the ') else s
 return re.sub(r'[^a-z0-9]+','-',s).strip('-')
def el(e,prefix,i):
 e=copy.deepcopy(e); k=e.pop('kind'); x=float(e.pop('x',0))*S; y=float(e.pop('y',0))*S
 if k=='rule': return {'id':f'{prefix}-{i:02d}-rule','type':'shape','kind':'line','x':round(x,3),'y':round(y,3),'ink':'ink','data':{'x2':round(x+float(e.get('w',960))*S,3),'y2':round(y,3),'width':float(e.get('weight',2))*S}}
 e.update({'id':f'{prefix}-{i:02d}-{k}','type':k,'x':round(x,3),'y':round(y,3),'scale':round(float(e.get('scale',1))*S,4)})
 if 'flip' in e: e['flipX']=bool(e.pop('flip'))
 if k=='figure': e['shirt']=role(e.get('shirt','green'))
 if k=='robot': e['color']=role(e.get('color','muted'))
 if k=='label': e['ink']=role(e.pop('color','ink'))
 if k=='bubble': e['text']='\n'.join(e.pop('lines',['"new line"'])); e.setdefault('tail','bottom')
 return e
def scene_template(s):
 sl=slug(s['name']); sl='blank' if sl=='blank-canvas' else sl; m=re.match(r'^(\d+)',s['name']); n=int(m.group(1)) if m else 0
 title=re.sub(r'^\d+\s*·\s*','',s['name']).strip(); desc,tags=meta.get(sl,('Start with nothing and make your own organisational nonsense.',['blank','remix']))
 poster={'number':n,'title':s.get('title',title.upper()),'issue':s.get('issue',f'№ {n:02d} · {title.upper()}'),'footer':s.get('footer','tomcw.xyz'),'caption':s.get('caption','"Just f*cking AI it."'),'captionY':round(float(s.get('captionY',1040))*S,3),'ruleY':None if s.get('ruleY') is None else round(float(s['ruleY'])*S,3)}
 strip={'v':1,'assetSet':3,'format':'square','layout':'single','palette':'cream','poster':poster,'panels':[{'id':'panel-1','background':'background/plain','layers':[el(x,sl,i+1) for i,x in enumerate(s.get('els',[]))]}],'credit':True}
 return {'template':{'id':sl,'title':title,'description':desc,'tags':tags,'order':n},'strip':strip}
items=[scene_template(s) for s in legacy]
# Helpers for the five newer ideas, authored in the same 1200-space drawing grammar.
def fig(x,y,shirt='green',scale=.7,expression='neutral',arm='down',hair='flat',lower='block',flip=False,chest=''): return {'kind':'figure','x':x,'y':y,'scale':scale,'shirt':shirt,'expression':expression,'arm':arm,'hair':hair,'lower':lower,'flip':flip,'chest':chest}
def bub(x,y,text,fs=28,tailX=130,skew=0,bold=False): return {'kind':'bubble','x':x,'y':y,'lines':text.split('\n'),'fontSize':fs,'tailX':tailX,'skew':skew,'bold':bold,'tail':'bottom'}
def lab(x,y,text,size=20,font='serif',align='start',italic=True,color='ink'): return {'kind':'label','x':x,'y':y,'text':text,'size':size,'font':font,'align':align,'italic':italic,'color':color}
def desk(x,y,w=380,groundY=80,legInset=35): return {'kind':'desk','x':x,'y':y,'w':w,'groundY':groundY,'legInset':legInset}
def lap(x,y,scale=.9,text='A.I.'): return {'kind':'laptop','x':x,'y':y,'scale':scale,'label':text}
def card(x,y,w,h,title,body,bodySize=60,footer=''): return {'kind':'card','x':x,'y':y,'w':w,'h':h,'title':title,'body':body,'bodySize':bodySize,'footer':footer}
def wb(x,y,w,h,header,big,crossed,bigSize=160): return {'kind':'whiteboard','x':x,'y':y,'w':w,'h':h,'header':header,'big':big,'crossed':crossed,'bigSize':bigSize}
def scene(n,title,els): return {'name':f'{n:02d} · The {title}','issue':f'№ {n:02d} · {title.upper()}','title':f'THE {title.upper()}','footer':'tomcw.xyz','caption':'"Just f*cking AI it."','captionY':1115,'ruleY':1050,'els':els}
extra=[
scene(12,'Efficiency Trap',[lab(315,210,'BEFORE',14,'mono','middle',False),lab(885,210,'AFTER',14,'mono','middle',False),fig(300,560,'green',.68,'happy'),desk(130,770,360,85),lap(310,690,.75),fig(880,550,'green',.68,'worried'),desk(700,770,360,85),lap(880,690,.75),lab(315,885,'one pointless process',19,'serif','middle'),lab(885,885,'two pointless processes',19,'serif','middle'),bub(125,285,'"I automated it!"',26,185,18),bub(730,260,'"Why do I have twice\nas much work?"',25,150,-10),lab(600,660,'→',50,'serif','middle',False)]),
scene(13,'Pilot',[card(315,315,570,420,'SUCCESSFUL PILOT','✓',120,'PLEASE DO NOT SCALE'),lab(600,785,'DISPLAY ONLY',15,'mono','middle',False,'accent'),fig(190,735,'mustard',.62),fig(1010,735,'ink',.62,'smug','point',lower='suit',flip=True),bub(735,145,'"It worked beautifully.\nSo naturally we stopped."',27,190,-10)]),
scene(14,'Procurement',[wb(180,235,650,500,'SCORING MATRIX','96.4%',['what users asked for','whether it works'],150),fig(1000,690,'ink',.78,'smug','point',lower='suit',flip=True),fig(130,835,'green',.5,'worried'),bub(680,90,'"After eighteen months,\nwe selected the best solution."',26,245,-12),lab(430,850,'it does not do the thing',24,'serif','middle',True,'accent')]),
scene(15,'Rebrand',[card(125,300,360,300,'OLD APPROACH','THING',72,'people · process · work'),card(715,300,360,300,'NEW APPROACH','THING™',72,'people · process · work'),lab(600,455,'→',50,'serif','middle',False),fig(960,705,'mustard',.62,'happy','raised'),bub(690,120,'"This changes everything."',28,215,-12),lab(600,790,'same diagram · new colours · new noun',21,'serif','middle')]),
scene(16,'Consultation',[card(745,190,300,220,'DECISION','DONE',58,'approved yesterday'),fig(220,720,'mustard',.54),fig(340,720,'green',.54),fig(460,720,'paper',.54,'worried'),fig(870,670,'ink',.72,'smug','point',lower='suit',flip=True),bub(620,115,'"We would really value\nyour input."',28,205,-8),lab(380,840,'the decision is on the wall',20,'serif','middle')])]
extra_meta={'efficiency-trap':('Automating your way further into a job nobody should be doing.',['efficiency','automation','work']),'pilot':('A beautifully successful pilot, preserved safely where nobody can scale it.',['pilots','innovation','organisations']),'procurement':('Eighteen months and a scoring matrix later, it still does not do the thing.',['procurement','technology','organisations']),'rebrand':('Same diagram. New colours. New noun. Applause.',['rebrand','strategy','organisations']),'consultation':('Consulting people about the decision already framed behind them.',['consultation','participation','decisions'])}
for s in extra:
 t=scene_template(s); t['template']['description'],t['template']['tags']=extra_meta[t['template']['id']]; items.append(t)
# Replace/deduplicate by id and order blank last.
d={i['template']['id']:i for i in items}; items=list(d.values()); items.sort(key=lambda i:(999 if i['template']['id']=='blank' else i['template'].get('order',99),i['template']['id']))
for item in items:
 n='99' if item['template']['id']=='blank' else f"{item['template']['order']:02d}"; (out/f"{n}-{item['template']['id']}.json").write_text(json.dumps(item,indent=2,ensure_ascii=False)+'\n')
print('wrote',len(items),'templates')