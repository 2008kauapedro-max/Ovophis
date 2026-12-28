import sys
def ed(path, old, new, count=1):
    s=open(path,encoding='utf-8').read(); n=s.count(old)
    if n!=count: sys.exit(f'FALHOU {path}: {n}x (esperado {count}): {old[:90]!r}')
    open(path,'w',encoding='utf-8').write(s.replace(old,new))
