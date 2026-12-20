import numpy as np, trimesh, sys, os
MH="/tmp/claude-0/mh"
def load_obj(p):
    V=[];F=[];G=[];g=None
    for line in open(p):
        if line.startswith('v '): V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('g '): g=line[2:].strip()
        elif line.startswith('f '):
            idx=[int(t.split('/')[0])-1 for t in line.split()[1:]]
            F.append(idx);G.append(g)
    return np.array(V),F,G
def load_target(p):
    d=[]
    for line in open(p):
        if line.startswith('#') or not line.strip(): continue
        a=line.split(); d.append((int(a[0]),float(a[1]),float(a[2]),float(a[3])))
    a=np.array(d); return a[:,0].astype(int),a[:,1:]
V,F,G=load_obj(f"{MH}/base.obj")
def shape(weights):
    v=V.copy()
    for name,w in weights.items():
        i,d=load_target(f"{MH}/{name}.target"); v[i]+=w*d
    return v
def tri(faces):
    out=[]
    for f in faces:
        if len(f)==4: out+= [[f[0],f[1],f[2]],[f[0],f[2],f[3]]]
        else: out.append(f[:3])
    return np.array(out)
def part(v, group):
    faces=[f for f,g in zip(F,G) if g==group]
    t=tri(faces); used=np.unique(t); remap=-np.ones(len(v),int); remap[used]=np.arange(len(used))
    return v[used], remap[t]
if __name__=="__main__":
    name,wts=sys.argv[1],eval(sys.argv[2])
    v=shape(wts)*0.1  # decimetres -> metres
    v[:,1]-=v[:,1].min()
    for grp in ["body","helper-tights","helper-skirt"]:
        pv,pf=part(v,grp)
        m=trimesh.Trimesh(pv,pf,process=False)
        m.export(f"/tmp/claude-0/mhwork/{name}-{grp}.obj")
        print(name,grp,len(pv),len(pf), "height", round(v[:,1].max(),3))
