"""Produces a tiny deterministic inference TEST FIXTURE, never a trained policy."""
import json
from pathlib import Path
import onnx
from onnx import helper,TensorProto
root=Path(__file__).resolve().parents[1]/'tests'/'fixtures'
root.mkdir(exist_ok=True)
weights=helper.make_tensor('W',TensorProto.FLOAT,[48,4],[0.0]*192)
bias=helper.make_tensor('B',TensorProto.FLOAT,[4],[0.25,0,0,0])
graph=helper.make_graph([helper.make_node('Gemm',['observations','W','B'],['actions'])],'test-fixture-not-trained',[helper.make_tensor_value_info('observations',TensorProto.FLOAT,[1,48])],[helper.make_tensor_value_info('actions',TensorProto.FLOAT,[1,4])],[weights,bias])
model=helper.make_model(graph,opset_imports=[helper.make_opsetid('',13)],ir_version=8)
onnx.checker.check_model(model)
onnx.save(model,root/'constant-action.onnx')
(root/'constant-action.json').write_text(json.dumps({'contract':'hsl-v1','name':'Integration test fixture — NOT TRAINED','description':'Deterministic constant action to verify ONNX execution; no learned weights.','training':'test-fixture','algorithm':'none','trainingSteps':0,'evaluation':'Tests inference only. Not a playable trained controller.'},indent=2))
