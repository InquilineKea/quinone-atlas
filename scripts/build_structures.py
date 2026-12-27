"""Reproducible local structures: PubChem isomeric SMILES -> ETKDGv3 -> MMFF94s.
Quinones are explicit graph transformations of source-identified catechols.
No conformer is an experimental structure, solvent ensemble, or docking result.
"""
import json, math, time, argparse
from pathlib import Path
from urllib.parse import quote
import requests
from rdkit import Chem, rdBase
from rdkit.Chem import AllChem, Descriptors, rdMolDescriptors, Crippen, rdChemReactions, Draw
from catalog import CATALOG, EXTENDED, DERIVED
ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'research'/'pubchem'; CACHE.mkdir(parents=True,exist_ok=True)
(ROOT/'public'/'structures').mkdir(parents=True,exist_ok=True)
FALLBACK={'bpf':'bisphenol F','cgen':'orobol','equol':'(S)-equol'}
def fetch(row):
 id,query,*_=row
 path=CACHE/(id+'.json')
 if path.exists(): return json.loads(path.read_text())
 for q in dict.fromkeys([query, FALLBACK.get(id,query)]):
  url='https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/'+quote(q,safe='')+'/property/MolecularFormula,MolecularWeight,IsomericSMILES,InChIKey/JSON'
  for retry in range(3):
   r=requests.get(url,timeout=50)
   if r.status_code==200:
    data=r.json()['PropertyTable']['Properties'][0]
    data['query']=q;data['sourceUrl']=url
    path.write_text(json.dumps(data,indent=2)); return data
   if r.status_code==404: break
   time.sleep(2*(retry+1))
 raise RuntimeError(f'PubChem unresolved: {id}: {r.status_code} {r.text[:150]}')
def export(row,mol,provenance,props=None):
 id,query,name,short,family,subclass,feature,context=row
 Chem.SanitizeMol(mol)
 smiles=Chem.MolToSmiles(mol,isomericSmiles=True)
 formula=rdMolDescriptors.CalcMolFormula(mol)
 if props: assert formula==props['MolecularFormula'],(id,formula,props['MolecularFormula'])
 mh=Chem.AddHs(mol)
 p=AllChem.ETKDGv3(); p.randomSeed=20261227
 ids=AllChem.EmbedMultipleConfs(mh,numConfs=6,params=p)
 if not ids: raise RuntimeError('Embedding failed '+id)
 assert AllChem.MMFFHasAllMoleculeParams(mh),id
 optim=AllChem.MMFFOptimizeMoleculeConfs(mh,mmffVariant='MMFF94s',maxIters=2500,numThreads=1)
 converged=[(e,i) for i,(status,e) in enumerate(optim) if status==0]
 assert converged,(id,'MMFF did not converge')
 _,best=min(converged)
 conf=mh.GetConformer(best)
 atoms=[]
 for a in mh.GetAtoms():
  pos=conf.GetAtomPosition(a.GetIdx())
  atoms.append({'element':a.GetSymbol(),'pos':[round(pos.x,5),round(pos.y,5),round(pos.z,5)],'cip':a.GetProp('_CIPCode') if a.HasProp('_CIPCode') else None})
 highlight={}
 for name_,smarts in {'catechol':'c1([OH])c([OH])cccc1','ortho-quinone':'[O]=[C]1[C](=[O])[C]=[C][C]=[C]1','para-quinone':'[O]=[C]1[C]=[C][C](=[O])[C]=[C]1','hydroxyl':'[OX2H]','carbonyl':'[CX3]=[OX1]'}.items():
  highlight[name_]=sorted({i for match in mh.GetSubstructMatches(Chem.MolFromSmarts(smarts)) for i in match})
 bonds=[{'a':b.GetBeginAtomIdx(),'b':b.GetEndAtomIdx(),'order':b.GetBondTypeAsDouble()} for b in mh.GetBonds()]
 sdf=Chem.MolToMolBlock(mh,confId=best)+'\n$$$$\n'
 (ROOT/'public'/'structures'/(id+'.sdf')).write_text(sdf)
 two=Chem.Mol(mol); AllChem.Compute2DCoords(two)
 drawer=Draw.MolDraw2DSVG(420,280);drawer.drawOptions().padding=.12
 drawer.DrawMolecule(two);drawer.FinishDrawing()
 (ROOT/'public'/'structures'/(id+'.svg')).write_text(drawer.GetDrawingText())
 provenance.update({'geometry':f'RDKit {rdBase.rdkitVersion}; ETKDGv3 seed 20261227; lowest MMFF94s energy of {len(ids)} conformers; converged', 'retrieved':'2026-12-27','stereochemistry':'PubChem specified stereocenters retained; no experimental geometry implied'})
 return {'id':id,'name':name,'short':short,'family':family,'subclass':subclass,'feature':feature,'context':context,'formula':formula,'mw':round(Descriptors.MolWt(mol),2),'smiles':smiles,'inchiKey':Chem.MolToInchiKey(mol),'logP':round(Crippen.MolLogP(mol),2),'tpsa':round(rdMolDescriptors.CalcTPSA(mol),2),'hbd':rdMolDescriptors.CalcNumHBD(mol),'hba':rdMolDescriptors.CalcNumHBA(mol),'rings':rdMolDescriptors.CalcNumRings(mol),'atoms':atoms,'bonds':bonds,'highlights':highlight,'provenance':provenance,'sources':(['timblin','bolton'] if id in ['2oh-e1','4oh-e1','2oh-e2','4oh-e2'] else ['dopamine'] if id=='dopamine' else ['zhang'] if id=='cgen' else ['song'])}
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--extended',action='store_true');args=parser.parse_args()
 result=[]; mols={}
 for row in CATALOG+(EXTENDED if args.extended else []):
  props=fetch(row)
  mol=Chem.MolFromSmiles(props.get('SMILES',props.get('IsomericSMILES','')))
  assert mol is not None,row[0]
  mols[row[0]]=mol
  data=export(row,mol,{'kind':'PubChem identity / computed conformer','cid':props['CID'],'url':f'https://pubchem.ncbi.nlm.nih.gov/compound/{props["CID"]}','query':props['query'],'pubchemFormula':props['MolecularFormula']},props)
  result.append(data); print('OK',row[0],props['CID'],data['formula'],flush=True)
 reaction=rdChemReactions.ReactionFromSmarts('[c:1]1([OH:7])[c:2]([OH:8])[c:3][c:4][c:5][c:6]1>>[C:1]1(=[O:7])[C:2](=[O:8])[C:3]=[C:4][C:5]=[C:6]1')
 for parent,id,name,short,family in DERIVED:
  products=reaction.RunReactants((mols[parent],)); assert products,id
  product=products[0][0]; Chem.SanitizeMol(product)
  assert abs(Descriptors.MolWt(mols[parent])-Descriptors.MolWt(product)-2.016)<.001,id
  base=next(m for m in result if m['id']==parent)
  row=(id,'',name,short,family,'ortho-Quinone','Adjacent ring carbonyls from catechol oxidation','Electrophilic redox-active intermediate. Modeled isolated structure, not a stable formulation or a safety prediction.')
  data=export(row,product,{'kind':'Derived graph / computed conformer','parent':parent,'parentCid':base['provenance']['cid'],'url':base['provenance']['url'],'transformation':'Catechol -> ortho-quinone; remove 2 H, replace two C–OH by C=O, dearomatize ring. No other atom or stereocenter changed.'})
  data['sources']=['dopamine'] if parent in ['dopamine','dopac'] else ['zhang'] if id=='cgenq' else ['bolton','timblin']; result.append(data)
  print('OK',id,data['formula'],flush=True)
 (ROOT/'src'/'data'/'molecules.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
 print('Exported',len(result),'molecules',flush=True)
if __name__=='__main__':main()
