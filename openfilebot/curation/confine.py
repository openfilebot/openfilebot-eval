"""Fail-closed Linux executor for a single isolated audio workspace."""
import os,sys,ctypes as c,struct,resource,errno
lib=c.CDLL(None,use_errno=True)
sec=c.CDLL('libseccomp.so.2')
def ok(n):
    if n<0: raise RuntimeError('confinement unavailable: '+str(c.get_errno()))
    return n
root,cmd=sys.argv[1:]
os.chdir(root)
os.setgroups([])
os.setgid(62031)
os.setuid(62031)
if len(sys.argv)==3 and os.environ.get('OBSERVE')=='1':
    # Only the parent owns the evidence channel. Inspect the executable and
    # argv via procfs, never the command string, PATH, or candidate stdout.
    import json,time
    child=os.fork()
    if child:
        seen=set()
        watches={}
        audit=ok(lib.inotify_init1(os.O_NONBLOCK|os.O_CLOEXEC))
        while True:
            done,status=os.waitpid(child,os.WNOHANG)
            if done: break
            pending=[child]
            while pending:
                pid=pending.pop()
                p='/proc/'+str(pid)
                try:
                    pending.extend(map(int,open(f'{p}/task/{pid}/children').read().split()))
                    if pid in seen or os.readlink(p+'/exe')!='/usr/bin/ffprobe': continue
                    args=open(p+'/cmdline','rb').read().decode().split('\0')[1:]
                    if '-show_chapters' not in args and '-show_entries' not in args: continue
                    if '-show_chapters' not in args and not any('chapter' in a for a in args): continue
                    for a in args:
                        if not a.lower().endswith('.mp3'): continue
                        path=os.path.realpath(os.path.join(os.readlink(p+'/cwd'),a))
                        if not path.startswith(root+'/'): continue
                        st=os.stat(path)
                        watch=lib.inotify_add_watch(audit,os.fsencode(path),1)
                        if watch>=0:
                            watches[watch]=(pid,[os.path.relpath(path,root),str(st.st_ino),str(st.st_ctime_ns)])
                        seen.add(pid)
                except (OSError,ValueError): pass
            try:
                data=os.read(audit,65536)
                while data:
                    wd,mask,_,n=struct.unpack('iIII',data[:16])
                    data=data[16+n:]
                    if mask&1 and wd in watches:
                        pid,record=watches.pop(wd)
                        if os.path.exists('/proc/'+str(pid)):
                            os.write(3,(json.dumps(record)+'\n').encode())
                        lib.inotify_rm_watch(audit,wd)
            except BlockingIOError: pass
            time.sleep(.001)
        os._exit(os.waitstatus_to_exitcode(status) if os.WIFEXITED(status) else 125)
    os.close(3)
os.umask(0o077)
for res,value in [(resource.RLIMIT_NPROC,48),(resource.RLIMIT_CPU,90),
                  (resource.RLIMIT_FSIZE,128<<20),(resource.RLIMIT_AS,2<<30),
                  (resource.RLIMIT_NOFILE,128),(resource.RLIMIT_CORE,0)]:
    resource.setrlimit(res,(value,value))
ok(lib.prctl(38,1,0,0,0))
if lib.syscall(444,0,0,1)<3: raise RuntimeError('Landlock ABI 3 required')
mask=(1<<15)-1
fd=ok(lib.syscall(444,struct.pack('Q',mask),8,0))
def allow(path,rights):
    handle=os.open(path,os.O_PATH|os.O_CLOEXEC)
    ok(lib.syscall(445,fd,1,struct.pack('Qi',rights,handle),0))
    os.close(handle)
for d in ['/usr/bin','/usr/lib','/usr/share']:
    allow(d,13)
for f in ['/etc/ld.so.cache','/dev/urandom']:
    allow(f,4)
allow('/dev/null',6)
allow('.',mask & ~((1<<6)|(1<<9)|(1<<10)|(1<<11)))
ok(lib.syscall(446,fd,0))
os.close(fd)
sec.seccomp_init.restype=c.c_void_p
ctx=c.c_void_p(sec.seccomp_init(0x7fff0000))
if not ctx: raise RuntimeError('no seccomp context')
for call in 'socket socketpair ptrace process_vm_readv process_vm_writev pidfd_getfd pidfd_send_signal kill tkill setsid setpgid unshare setns mount bpf perf_event_open io_uring_setup keyctl open_by_handle_at'.split():
    nr=ok(sec.seccomp_syscall_resolve_name(call.encode()))
    ok(sec.seccomp_rule_add(ctx,0x50000|errno.EPERM,nr,0))
ok(sec.seccomp_load(ctx))
os.execve('/bin/bash',['bash','--noprofile','--norc','-c',cmd],{
    'HOME':root,'TMPDIR':root,'PATH':'/usr/bin:/bin','LANG':'C.UTF-8',
    'OPENBLAS_NUM_THREADS':'1','PYTHONDONTWRITEBYTECODE':'1'})
