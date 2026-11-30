// Fixed-capacity, observation-only admission. No allocator in queue transitions.
const MAX_SAFE:u64=9_007_199_254_740_991;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Entry{pub sequence:u64,pub frame:u64}
#[derive(Clone)]
pub struct Queue{slots:[Entry;32],head:usize,len:usize,next:u64,acked:u64,rejected:u64,active:bool}
impl Queue{
 pub const fn new()->Self{Self{slots:[Entry{sequence:0,frame:0};32],head:0,len:0,next:1,acked:0,rejected:0,active:false}}
 pub fn offer(&mut self,frame:u64)->bool{if frame>MAX_SAFE||self.len==32||self.next==MAX_SAFE{self.rejected=self.rejected.saturating_add(1);return false}self.slots[(self.head+self.len)&31]=Entry{sequence:self.next,frame};self.next+=1;self.len+=1;true}
 pub fn begin(&mut self,fps:f64,elapsed:f64,visible:bool)->Option<Entry>{if self.active||!visible||!fps.is_finite()||fps<30.0||!elapsed.is_finite()||elapsed<0.0||elapsed>24.0||self.len==0{return None}self.active=true;Some(self.slots[self.head])}
 pub fn complete(&mut self,sequence:u64,ok:bool)->bool{if !self.active||self.slots[self.head].sequence!=sequence{return false}self.active=false;if ok{self.head=(self.head+1)&31;self.len-=1;self.acked+=1}ok}
 pub fn status(&self)->(usize,u64,u64,u64,bool){(self.len,self.next-1,self.acked,self.rejected,self.active)}
}
#[cfg(target_arch="wasm32")]
mod wasm{
 use super::*;use std::cell::RefCell;
 struct State{committed:Queue,candidate:Option<Queue>,prior:Option<Queue>,last:u32}
 thread_local!{static Q:RefCell<State>=const{RefCell::new(State{committed:Queue::new(),candidate:None,prior:None,last:0})};}
 #[no_mangle]pub extern "C" fn prepare(id:u32,op:u32,a:f64,b:f64,c:u32)->f64{Q.with(|q|{let mut s=q.borrow_mut();if s.last.checked_add(1)!=Some(id)||s.candidate.is_some()||s.prior.is_some(){return -1.0}let mut v=s.committed.clone();let result=match op{0=>v.offer(if a.is_finite()&&a>=0.0&&a.fract()==0.0&&a<=MAX_SAFE as f64{a as u64}else{u64::MAX}) as u8 as f64,1=>v.begin(a,b,c==1).map_or(0.0,|e|e.sequence as f64),2=>if a.is_finite()&&a>=1.0&&a.fract()==0.0&&a<=MAX_SAFE as f64{v.complete(a as u64,c==1) as u8 as f64}else{0.0},_=>return -1.0};s.candidate=Some(v);result})}
 #[no_mangle]pub extern "C" fn inspect(candidate:u32,field:u32)->f64{Q.with(|q|{let s=q.borrow();let v=if candidate==1{match &s.candidate{Some(v)=>v,None=>return -1.0}}else{&s.committed};let (p,a,k,r,b)=v.status();match field{0=>p as f64,1=>a as f64,2=>k as f64,3=>r as f64,4=>b as u8 as f64,5..=68=>{let i=((field-5)/2) as usize;if i>=p{return -1.0}let e=v.slots[(v.head+i)&31];if field%2==1{e.sequence as f64}else{e.frame as f64}},_=>-1.0}})}
 #[no_mangle]pub extern "C" fn publish()->u32{Q.with(|q|{let mut s=q.borrow_mut();if let Some(v)=s.candidate.take(){s.prior=Some(s.committed.clone());s.committed=v;1}else{0}})}
 #[no_mangle]pub extern "C" fn phase()->u32{Q.with(|q|{let s=q.borrow();if s.prior.is_some(){2}else if s.candidate.is_some(){1}else{0}})}
 #[no_mangle]pub extern "C" fn seal(id:u32)->u32{Q.with(|q|{let mut s=q.borrow_mut();if id!=0&&id==s.last&&s.prior.is_none()&&s.candidate.is_none(){return 1}if s.last.checked_add(1)==Some(id)&&s.prior.is_some(){s.prior=None;s.last=id;1}else{0}})}
 #[no_mangle]pub extern "C" fn receipt()->u32{Q.with(|q|q.borrow().last)}
 #[no_mangle]pub extern "C" fn rollback()->u32{Q.with(|q|{let mut s=q.borrow_mut();if let Some(v)=s.prior.take(){s.committed=v;1}else{0}})}
 #[no_mangle]pub extern "C" fn abort()->u32{Q.with(|q|q.borrow_mut().candidate.take().is_some() as u32)}
}
#[test]fn capacity_and_retry(){let mut q=Queue::new();for i in 0..32{assert!(q.offer(i))}assert!(!q.offer(32));assert_eq!(q.begin(29.9,0.0,true),None);assert_eq!(q.begin(60.0,25.0,true),None);assert_eq!(q.begin(60.0,0.0,false),None);assert_eq!(q.begin(60.0,0.0,true).unwrap().sequence,1);assert!(!q.complete(2,true));assert!(!q.complete(1,false));for i in 1..=32{assert_eq!(q.begin(30.0,24.0,true).unwrap().sequence,i);assert!(q.complete(i,true))}assert_eq!(q.status(),(0,32,32,1,false));}
#[test]fn wraps(){let mut q=Queue::new();for i in 0..4096{assert!(q.offer(i));let e=q.begin(60.0,1.0,true).unwrap();assert_eq!(e.frame,i);assert!(q.complete(e.sequence,true))}assert_eq!(q.status(),(0,4096,4096,0,false));}
#[test]fn invalid(){let mut q=Queue::new();assert!(!q.offer(MAX_SAFE+1));assert!(q.offer(1));for (f,e) in [(f64::NAN,0.0),(f64::INFINITY,0.0),(60.0,-1.0),(60.0,f64::NAN)]{assert_eq!(q.begin(f,e,true),None)}}
