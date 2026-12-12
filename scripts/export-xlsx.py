import sys,json,zipfile,io,xml.sax.saxutils as x
data=json.load(sys.stdin); buf=io.BytesIO()
def col(i):
    s=''
    while i:i,j=divmod(i-1,26);s=chr(65+j)+s
    return s
rows=[]
for i,row in enumerate(data,1):
    cells=[]
    for j,v in enumerate(row,1):
        ref=col(j)+str(i)
        if isinstance(v,(int,float)) and not isinstance(v,bool):cells.append(f'<c r="{ref}"><v>{v}</v></c>')
        else:cells.append(f'<c r="{ref}" t="inlineStr"><is><t xml:space="preserve">{x.escape(str(v if v is not None else ""))}</t></is></c>')
    rows.append(f'<row r="{i}">'+''.join(cells)+'</row>')
with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
    z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    z.writestr('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Recorte" sheetId="1" r:id="rId1"/></sheets></workbook>')
    z.writestr('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
    z.writestr('xl/worksheets/sheet1.xml','<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+''.join(rows)+'</sheetData></worksheet>')
sys.stdout.buffer.write(buf.getvalue())
