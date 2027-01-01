"""Ужимает модель голоса вдвое: веса хранятся в 16 битах и разворачиваются при загрузке.

pip install onnx; python tools/shrink-voice.py вход.onnx выход.onnx
"""
import onnx,sys,numpy as np
from onnx import numpy_helper as nh,helper as h,TensorProto as T
m=onnx.load(sys.argv[1]);g=m.graph;new=[];nodes=[]
for i in g.initializer:
    if i.data_type==T.FLOAT and np.prod(i.dims)>256:
        a=nh.to_array(i).astype(np.float16);t=nh.from_array(a,i.name+'_h');new.append(t);nodes.append(h.make_node('Cast',[i.name+'_h'],[i.name],to=T.FLOAT))
    else:new.append(i)
del g.initializer[:];g.initializer.extend(new);old=list(g.node);del g.node[:];g.node.extend(nodes+old);onnx.save(m,sys.argv[2])
