"""Check exported coordinates, SDF graphs, stereochemistry and PubChem identities."""
from pathlib import Path
import json, math
from rdkit import Chem
from rdkit.Chem import Descriptors, rdMolDescriptors
ROOT=Path(__file__).resolve().parents[1]
data=json.loads((ROOT/'src/data/molecules.json').read_text())
expected={'bq14':('C6H4O2',4650),'e1q23':('C18H20O3',None),'e1q34':('C18H20O3',None),'e2q23':('C18H22O3',None),'e2q34':('C18H22O3',None),'cgenq':('C15H8O6',None),'daq':('C8H9NO2',None)}
assert len({m['id'] for m in data})==len(data)
for m in data:
 id=m['id']; sm=Chem.MolFromSmiles(m['smiles']); assert sm is not None,id
 sdf=Chem.MolFromMolFile(str(ROOT/'public/structures'/f'{id}.sdf'),removeHs=False)
 assert sdf is not None,id
 assert sdf.GetNumAtoms()==len(m['atoms']),id
 assert sdf.GetNumBonds()==len(m['bonds']),id
 assert rdMolDescriptors.CalcMolFormula(sdf)==m['formula']==rdMolDescriptors.CalcMolFormula(sm),id
 assert abs(Descriptors.MolWt(sm)-m['mw'])<.006,id
 assert Chem.MolToInchiKey(sm)==m['inchiKey'],id
 Chem.AssignAtomChiralTagsFromStructure(sdf,replaceExistingTags=True)
 Chem.AssignStereochemistry(sdf,cleanIt=True,force=True)
 assert Chem.MolToInchiKey(sdf)==m['inchiKey'],(id,'3D stereochemistry disagrees with graph',Chem.MolToInchiKey(sdf),m['inchiKey'])
 assert all(math.isfinite(v) for a in m['atoms'] for v in a['pos']),id
 assert len({tuple(a['pos']) for a in m['atoms']})==len(m['atoms']),id
 for b in m['bonds']:
  d=math.dist(m['atoms'][b['a']]['pos'],m['atoms'][b['b']]['pos']);assert .8<d<2.2,(id,d)
 assert (ROOT/'public/structures'/f'{id}.svg').stat().st_size>500,id
 if id in expected:
  formula,cid=expected[id];assert m['formula']==formula,id
  if cid: assert m['provenance']['cid']==cid,id
 if m['subclass'].startswith('ortho-Quinone'):assert len(m['highlights']['ortho-quinone'])==8,id
 if m.get('radicalElectrons'):
  assert sum(a.GetNumRadicalElectrons() for a in sdf.GetAtoms())==m['radicalElectrons']==1,id
  assert Chem.GetFormalCharge(sdf)==m['formalCharge']==-1,id
  assert sum(a.get('radicals',0) for a in m['atoms'])==1,id
  assert sum(a.get('charge',0) for a in m['atoms'])==-1,id
  assert m['normalModesAvailable'] is False,id
  parent=next(x for x in data if x['id']==m['provenance']['parent'])
  assert m['formula'].removesuffix('-')==parent['formula'],id
  assert all(abs(x-y)<1e-3 for a,b in zip(m['atoms'],parent['atoms']) for x,y in zip(a['pos'],b['pos'])),id
 cache=ROOT/'research/pubchem'/f'{id}.json'
 if cache.exists():assert json.loads(cache.read_text())['InChIKey']==m['inchiKey'],(id,'PubChem identity mismatch')
 print(f'PASS {id}: graph, formula, 3D chirality, bond lengths, SDF, SVG')
print(f'Validated {len(data)} structures; independent stereochemistry assignment from 3D agrees with each source graph.')
