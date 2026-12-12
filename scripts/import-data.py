#!/usr/bin/env python3
"""Importação XLSX sem dependências, com auditoria, conciliação e publicação atômica."""
import argparse, collections, datetime as dt, hashlib, json, pathlib, re, unicodedata, zipfile, xml.etree.ElementTree as ET, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
NS={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
FILES={'2024':'03.01  2024 PARA SISTEMA NOBERTO.xlsx','2025_2026':'consolidado 25 e 26.xlsx','regions':'escritorios regionais.xlsx','seminario':'SEMINARIOS_RESUMOS_COM_2024.xlsx','trilha':'TRILHAS_RESUMOS_COM_2024.xlsx'}
MONTHS=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']
EXPECTED={'seminario:2024':[63,1266],'seminario:2025':[427,8264],'seminario:2026':[283,4905],'trilha:2024':[52,795],'trilha:2025':[409,7664],'trilha:2026':[280,5107]}
def clean(v): return ' '.join(str(v or '').split()).strip()
def fold(v): return ''.join(c for c in unicodedata.normalize('NFD',clean(v).lower()) if not unicodedata.combining(c))
EXCEL_ERRORS={'#REF!','#N/A','#N/A!','#VALUE!','#DIV/0!','#NAME?','#NUM!','#NULL!','#SPILL!','#CALC!','#GETTING_DATA','#GETTING_DATA!','#CONNECT!','#BLOCKED!','#UNKNOWN!','#FIELD!','#BUSY!','#PYTHON!','#DATA!','#ERROR!'}
class SheetRow(dict):
    def __init__(self):
        super().__init__()
        self.excel_errors=set()
def is_excel_error(value):
    return clean(value).upper() in EXCEL_ERRORS
def optional_text(row,col,field,source,issues):
    value=row.get(col,'')
    if col in getattr(row,'excel_errors',set()) or is_excel_error(value):
        issues.append({'type':'excel_cell_error','field':field,'value':value,'cell':col+str(source['row']),**source})
        return ''
    return value
def city_key(v):
    k=fold(v).strip(' .')
    return {'canide':'caninde','s. goncalo do amarante':'sao goncalo do amarante','fortalez a':'fortaleza','pernaforte':'penaforte'}.get(k,k)
def region_key(v):
    k=fold(v)
    if 'itapipoca' in k or 'oeste' in k:return 'itapipoca/oeste'
    if k in ('leste','litoral leste'):return 'litoral leste'
    return k.replace('-',' ')
def xlsx(path):
    with zipfile.ZipFile(path) as z:
        ss=[]
        if 'xl/sharedStrings.xml' in z.namelist():
            ss=[''.join(x.text or '' for x in e.findall('.//m:t',NS)) for e in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',NS)]
        rel={x.attrib['Id']:x.attrib['Target'].lstrip('/') for x in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
        for s in ET.fromstring(z.read('xl/workbook.xml')).findall('m:sheets/m:sheet',NS):
            p=rel[s.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']]
            rows=[]
            for row in ET.fromstring(z.read(p if p.startswith('xl/') else 'xl/'+p)).findall('m:sheetData/m:row',NS):
                d=SheetRow()
                for c in row:
                    v=c.find('m:v',NS); typ=c.attrib.get('t')
                    val=ss[int(v.text)] if typ=='s' and v is not None else ''.join(x.text or '' for x in c.findall('.//m:t',NS)) if typ=='inlineStr' else v.text if v is not None else ''
                    col=re.sub(r'\d','',c.attrib['r'])
                    if typ=='e':d.excel_errors.add(col)
                    if val is not None and clean(val):d[col]=clean(val)
                rows.append((int(row.attrib['r']),d))
            yield s.attrib['name'],rows
def excel_date(v):
    try:
        if re.fullmatch(r'\d{5}(?:\.0+)?',str(v)):return (dt.date(1899,12,30)+dt.timedelta(days=int(float(v)))).isoformat()
        if re.fullmatch(r'\d{1,2}/\d{1,2}/\d{4}',str(v)):return dt.datetime.strptime(v,'%d/%m/%Y').date().isoformat()
    except ValueError:pass
    return None
def period_dates(v,y,m):
    a=excel_date(v)
    if a:return a,a
    match=re.fullmatch(r'\s*(\d{1,2})(?:\s*[./]\s*(\d{1,2}))?\s*[aAàÀ-]\s*(\d{1,2})\s*[./]\s*(\d{1,2})\s*\.?\s*',v)
    if not match:return None,None
    d1,m1,d2,m2=match.groups()
    try:
        m1=int(m1 or m);m2=int(m2)
        a=dt.date(y,m1,int(d1));b=dt.date(y+(m2<m1),m2,int(d2))
        if b<a:return None,None
        return a.isoformat(),b.isoformat()
    except (ValueError,TypeError):return None,None
def totals(records,keys):
    d=collections.defaultdict(lambda:[0,0])
    for r in records:
        k=tuple(r[x] for x in keys);d[k][0]+=1;d[k][1]+=r['participants']
    return dict(d)
def atomic_json(path,data):
    path.parent.mkdir(parents=True,exist_ok=True);tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8');tmp.replace(path)
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--raw',type=pathlib.Path,default=ROOT/'data/raw');ap.add_argument('--out',type=pathlib.Path,default=ROOT/'data/normalized/dataset.json');ap.add_argument('--baseline',action='store_true');args=ap.parse_args()
    paths={k:args.raw/v for k,v in FILES.items()}
    for p in paths.values():
        if not p.is_file():raise ValueError('Fonte ausente: '+str(p))
    catalog={};regions={};records=[];issues=[];errors=[];seen=set()
    for _,rows in xlsx(paths['regions']):
        for i,r in rows:
            if 'B' not in r:continue
            reg=clean(r['A']);rk=region_key(reg);regions[rk]=reg
            for raw in r['B'].split(';'):
                name=raw.strip(' .');k=city_key(name)
                if not k:continue
                if k in catalog:errors.append('Município repetido no cadastro: '+name)
                if k=='caninde':name='Canindé'
                if k=='cascavel':name='Cascavel'
                catalog[k]={'id':k,'name':name,'region':rk}
    if len(catalog)!=184 or len(regions)!=12:errors.append('Cadastro esperado: 184 municípios, 12 regionais.')
    for key in ('2024','2025_2026'):
        for sheet,rows in xlsx(paths[key]):
            t='seminario' if fold(sheet).startswith('semin') else 'trilha' if fold(sheet).startswith('trilha') else None
            if not t:continue
            old=key=='2024';prev=None
            for row,r in rows:
                if row<(3 if old else 2) or not r:continue
                if not old and not re.fullmatch(r'\d+',r.get('A','')):
                    # Continuação de texto em linhas quebradas; jamais vira ação.
                    if prev and set(r).issubset({'G','H','I','J'}):
                        for col,field in [('G','ug'),('H','kitchenRaw'),('I','venue'),('J','address')]:
                            if col in r:prev[field]=clean(prev[field]+' '+optional_text(r,col,field,{'file':paths[key].name,'sheet':sheet,'row':row},issues))
                        issues.append({'type':'continuation','sheet':sheet,'row':row})
                    elif 'K' in r and set(r)=={'K'}:pass
                    else:issues.append({'type':'ignored_non_action','sheet':sheet,'row':row})
                    continue
                city=r.get('A' if old else 'E','');ck=city_key(city)
                p=r.get(('G' if t=='seminario' else 'F') if old else 'K','')
                if not re.fullmatch(r'\d+',p) or ck not in catalog:
                    errors.append(f'{sheet}:{row}: participantes ou município inválidos ({city}, {p})');continue
                y=2024 if old else int(r.get('C','0'))
                if y not in (2024,2025,2026):errors.append(f'{sheet}:{row}: ano inválido');continue
                raw=r.get(('F' if t=='seminario' else 'E') if old else 'F','')
                if old:
                    start=excel_date(raw);end=start if t=='seminario' else None
                    if not start:errors.append(f'{sheet}:{row}: data inválida');continue
                    m=int(start[5:7])
                else:
                    try:m=MONTHS.index(fold(r.get('D')))+1
                    except ValueError:errors.append(f'{sheet}:{row}: mês inválido');continue
                    start,end=period_dates(raw,y,m)
                sourceid=None if old else r['A'];identity=f'{t}:{y}:{sourceid or row}'
                if identity in seen:errors.append('Identificador duplicado: '+identity);continue
                seen.add(identity)
                if start and (int(start[:4])!=y or int(start[5:7])!=m):issues.append({'type':'date_conflict','id':identity,'year':y,'month':m,'date':start,'sheet':sheet,'row':row})
                if not start:issues.append({'type':'unparsed_period','id':identity,'sheet':sheet,'row':row,'period':raw})
                rec={'id':identity,'sourceId':sourceid,'type':t,'year':y,'month':m,'city':ck,'region':catalog[ck]['region'],'participants':int(p),'countNature':'inscritos' if old and t=='seminario' else 'participantes','start':start,'end':end,'period':raw,'ug':r.get('B' if old else 'G',''),'kitchenRaw':r.get('C' if old else 'H',''),'venue':'' if old else r.get('I',''),'address':r.get('D' if old else 'J',''),'neighborhood':r.get('E','') if old and t=='seminario' else '','source':{'file':paths[key].name,'sheet':sheet,'row':row}}
                fields={'ug':'B' if old else 'G','kitchenRaw':'C' if old else 'H','address':'D' if old else 'J'}
                if not old:fields['venue']='I'
                if old and t=='seminario':fields['neighborhood']='E'
                for field,col in fields.items():
                    rec[field]=optional_text(r,col,field,rec['source'],issues)
                records.append(rec);prev=rec
    # Não dividir barras, vírgulas ou nomes compostos sem vínculo validado.
    for r in records:
        r['ugId']=fold(r['ug']) or None
        kitchens=[]
        for v in (clean(x) for x in r['kitchenRaw'].split(';')):
            if is_excel_error(v):
                issues.append({'type':'excel_cell_error','field':'kitchenRaw','value':v,**r['source']})
            elif v:
                kitchens.append(v)
        r['kitchenRaw']='; '.join(kitchens) if any(is_excel_error(v) for v in r['kitchenRaw'].split(';')) else r['kitchenRaw']
        r['kitchens']=[{'id':r['city']+'|'+fold(v),'name':v} for v in kitchens]
        if not r['ugId']:issues.append({'type':'missing_ug','id':r['id']})
        if not r['kitchens']:issues.append({'type':'missing_kitchen','id':r['id']})
    actual=totals(records,['type','city']);actual_regions=totals(records,['type','region'])
    for t in ('seminario','trilha'):
        reference={};ref_regions={}
        for sheet,rows in xlsx(paths[t]):
            if sheet=='municipios_com2024':
                for _,r in rows:
                    if r.get('C','').isdigit() and r.get('D','').isdigit() and r.get('B') and 'total' not in fold(r['B']):
                        k=(t,city_key(r['B']))
                        if k in reference:errors.append('Município repetido no resumo: '+str(k))
                        reference[k]=[int(r['C']),int(r['D'])]
            if sheet=='regional_com2024':
                for _,r in rows:
                    if r.get('B','').isdigit() and r.get('C','').isdigit() and r.get('A') and 'total' not in fold(r['A']):
                        ref_regions[(t,region_key(r['A']))]=[int(r['B']),int(r['C'])]
        for current,ref,label in [(actual,reference,'municipal'),(actual_regions,ref_regions,'regional')]:
            for k in set(ref)|{k for k in current if k[0]==t}:
                if current.get(k)!=ref.get(k):errors.append(f'Conciliação {label}: {k} matriz={current.get(k)} resumo={ref.get(k)}')
    annual={':'.join(map(str,k)):v for k,v in totals(records,['type','year']).items()}
    if args.baseline and annual!=EXPECTED:errors.append('Totais divergentes da versão inicial: '+str(annual))
    audit={'annual':annual,'issues':issues,'errors':errors,'files':{k:{'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for k,p in paths.items()}}
    atomic_json(ROOT/'data/audit/last-import.json',audit)
    if errors:raise ValueError('Importação rejeitada; versão anterior preservada.\n'+'\n'.join(errors[:30]))
    data={'records':records,'cities':list(catalog.values()),'regions':[{'id':k,'name':v} for k,v in regions.items()],'meta':{'importedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'annual':annual,'issues':dict(collections.Counter(x['type'] for x in issues)),'files':audit['files']}}
    atomic_json(args.out,data)
    print(json.dumps({'records':len(records),'participants':sum(r['participants'] for r in records),'annual':annual,'cities':len(catalog),'issues':data['meta']['issues']},ensure_ascii=False))
if __name__=='__main__':
    try:main()
    except Exception as e:print(str(e),file=sys.stderr);sys.exit(1)
