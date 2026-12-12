import importlib.util,pathlib,unittest
p=pathlib.Path(__file__).resolve().parents[1]/'scripts/import-data.py'
s=importlib.util.spec_from_file_location('importer',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
class ExcelErrors(unittest.TestCase):
    def test_optional(self):
        for value in ['#REF!','#N/A','#VALUE!','#DIV/0!','#NAME?','#NUM!','#NULL!','#SPILL!']:
            row=m.SheetRow();row['G']=value;issues=[]
            self.assertEqual(m.optional_text(row,'G','ug',{'file':'test.xlsx','sheet':'Trilhas','row':329},issues),'')
            self.assertEqual(issues[0]['cell'],'G329')
            self.assertEqual(issues[0]['value'],value)
    def test_typed_error(self):
        row=m.SheetRow();row['G']='unknown future error';row.excel_errors.add('G')
        self.assertEqual(m.optional_text(row,'G','ug',{'row':2},[]),'')
    def test_valid_text(self):
        row=m.SheetRow();row['G']='Instituto #1';issues=[]
        self.assertEqual(m.optional_text(row,'G','ug',{'row':2},issues),'Instituto #1')
        self.assertFalse(issues)
if __name__=='__main__':unittest.main()
