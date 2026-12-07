import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
read=lambda name:json.loads((root/'evidence'/name).read_text())
unit=read('unit-results.json');browser=read('browser-results.json');matches=read('matches.json')
result={'unit':{'passed':unit['numPassedTests'],'failed':unit['numFailedTests']},'browser':browser['stats'],'matches':{'count':len(matches),'hiderWins':sum(m['winner']=='hider' for m in matches),'seekerWins':sum(m['winner']=='seeker' for m in matches)},'training':{'performed':False,'inferenceFixture':'tests/fixtures/constant-action.onnx'},'productionBuild':(root/'dist/index.html').exists()}
for variant in ['desktop','mobile']:
 path=root/'evidence'/f'performance-{variant}.json'
 if path.exists():result[f'performance_{variant}']=json.loads(path.read_text())
(root/'evidence/summary.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))
