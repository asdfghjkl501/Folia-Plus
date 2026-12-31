import sys,ctypes as c,uuid,time
P=c.c_void_p
I=c.c_int
F=c.c_float
B=c.byref
def g(s):return c.create_string_buffer(uuid.UUID(s).bytes_le)
def ok(hr):
 if hr<0:raise ValueError(hex(hr&0xffffffff))
def call(p,i,*args):
 fn=c.cast(p,c.POINTER(P))[0]
 fn=c.cast(fn,c.POINTER(P))[i]
 ok(c.WINFUNCTYPE(c.c_long,P,*[t for t,v in args])(fn)(p,*[v for t,v in args]))
def get(p,i,cls,*args):
 v=cls();call(p,i,*args,(P,B(v)));return v
def qi(p,gid):return get(p,0,P,(P,g(gid)))
def activate(d,gid):return get(d,3,P,(P,g(gid)),(I,23),(P,None))
ids=set(sys.argv[1:])
o=c.windll.ole32;o.CoInitialize(None)
de=P();ok(o.CoCreateInstance(g('BCDE0395-E52F-467C-8E3D-C4579291692E'),None,23,g('A95664D2-9614-4F35-A746-DE8DB63617E6'),B(de)))
ds=get(de,3,P,(I,0),(I,1))
for j in range(get(ds,3,I).value):
 try:
  d=get(ds,4,P,(I,j));mgr=activate(d,'77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F');lst=get(mgr,5,P)
  for k in range(get(lst,3,I).value):
   a=get(lst,4,P,(I,k));a2=qi(a,'BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D')
   pid=get(a2,14,I).value
   if str(pid) not in ids:continue
   if not get(a,3,I).value:continue
   vol=qi(a,'87CE5498-68D6-44E5-9215-6DA47EF883D8')
   meter=qi(a,'C02216F6-8C67-4B5B-9D00-D008E73E0064')
   samples=[]
   for n in range(25):
    samples.append(get(meter,3,F).value);time.sleep(.08)
   print('PID',pid,'mute',get(vol,6,I).value,'peak',round(max(samples),5),'nonzero',sum(v>0 for v in samples))
 except Exception as e:print('meter unavailable',str(e))
