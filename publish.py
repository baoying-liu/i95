"""Validate an already redacted i95-2026 plan. For publication use the authenticated Roamline app."""
import http.client,subprocess,uuid
import argparse,datetime as dt,json,math,pathlib,re,sys
def require(ok,why):
    if not ok: raise ValueError(why)
def point(q):
    return type(q)==list and len(q)==2 and all(type(v) in (float,int) and math.isfinite(v) for v in q) and 23<=q[0]<=50 and -90<=q[1]<=-65
def validate(p):
    require(set(p)==set('version tripId revision updatedAt startDate returnDate timezone stops route'.split()),'只接受公开行程字段，不能上传 Roamline 项目原件')
    require(p['version']==1 and p['tripId']=='i95-2026' and p['timezone']=='America/New_York','行程或时区不对')
    require(type(p['revision'])==int and 0<p['revision']<2**53,'revision 必须为正整数')
    start=dt.date.fromisoformat(p['startDate'])
    require(start.year==2026 and start.month==12 and dt.date.fromisoformat(p['returnDate'])>start,'检查出发日期与返程日期')
    require(dt.datetime.fromisoformat(p['updatedAt'].replace('Z','+00:00')).tzinfo is not None,'请给出带时区的时间')
    ids=set(); prev=None; days=set()
    def image(k):
        return isinstance(k,str) and (not k or (re.fullmatch('[0-9ab]{2,4}',k) and (pathlib.Path(__file__).parent/'img'/(k+'.jpg')).exists()))
    require(2<=len(p['stops'])<=150,'站点数不对')
    fields=set('id d t city state cn lat lng details photo say end'.split())
    def validtime(t):return bool(re.fullmatch('(?:[01][0-9]|2[0-3]):[0-5][0-9]',t))
    for s in p['stops']:
        require(fields<=set(s)<=fields|{'ev'} and type(s.get('ev',False))==bool,'站点字段有误，请去除地址、备注等私有属性')
        require(type(s['d'])==int and start.day<=s['d']<=31 and validtime(s['t']) and (not s['end'] or validtime(s['end'])),'检查站点日期和时间')
        current=(s['d'],s['t']);require(not prev or prev<=current,'停靠点须按预计时间排序'); prev=current;days.add(s['d'])
        require(re.fullmatch('[a-z0-9-]{1,64}',s['id']) and s['id'] not in ids,'站点 ID 必须唯一');ids.add(s['id'])
        require(point([s['lat'],s['lng']]) and image(s['photo']),'站点坐标或主图有误')
        require(all(isinstance(s[k],str) and len(s[k])<=100 for k in ['city','state','cn','say']),'城市、州或说明有误')
        require(type(s['details'])==list and all(type(a)==list and len(a) in (2,3) and all(type(v)==str and len(v)<180 for v in a) and (len(a)==2 or image(a[2])) for a in s['details']),'活动或配图有误')
    require(min(days)==start.day and len(days)<=6 and len(days)==len(p['route']),'每日路线数量与日期不符')
    require(all(type(a)==list and 2<=len(a)<=20000 and all(point(q) for q in a) for a in p['route']),'公开路线坐标有误')
    require(not re.search(r'(?i)\b(?:apt|suite|unit|token|airbnb|password|cabin|campsite)\b|门牌|房号|小木屋|住址|密码|车牌|https?://',json.dumps(p,ensure_ascii=False)),'疑似含私人内容或外链，请先检查')
def publish(p):
    key=subprocess.check_output(['security','find-generic-password','-a','roamline-i95','-s','dev.baoying.roamline.publisher','-w']).strip().decode()
    api=http.client.HTTPSConnection('roamline-i95.codex-sync-19521cce.workers.dev',timeout=15)
    def request(method,part,body=None,**headers):
        api.request(method,'/api/trips/i95-2026/'+part,body,{
            'Authorization':'Bearer '+key,'Content-Type':'application/json','User-Agent':'Roamline/1.6',**headers})
        res=api.getresponse()
        require(res.status==200,'写入服务返回 '+str(res.status)+'，请核对在线版本及授权')
        return json.loads(res.read())
    status=request('GET','status')
    require(status['enabled'] and status['revision']==p['revision'],'请先获取最新公开版本')
    p['revision']+=1
    p['updatedAt']=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    result=request('PUT','plan',json.dumps(p,ensure_ascii=False).encode(),
        **{'If-Match':str(status['sequence']),'X-Request-ID':str(uuid.uuid4())})
    print('公开版本',result['revision'])
def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('file',type=pathlib.Path)
    a.add_argument('--publish',action='store_true',help='Replace the public plan. This also resets live feeds and history.')
    args=a.parse_args()
    p=json.loads(args.file.read_text(encoding='utf8'));validate(p)
    print('公开行程检查通过，共',len(p['stops']),'站。请人工核对所有坐标、路线与文字已脱敏。')
    if args.publish:publish(p)
if __name__=='__main__':
    try:main()
    except (ValueError,TypeError,KeyError,OSError) as ex:sys.exit(str(ex))
