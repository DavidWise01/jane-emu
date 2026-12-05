#![deny(unsafe_op_in_unsafe_fn)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Kind { Unknown=0, Unresolved=1, Controlled=2, Approaching=3, Near=4, Moving=5, Stationary=6 }
#[no_mangle]
pub extern "C" fn recognize(known:u32, controlled:u32, motion:u32, proximity:u32)->u32 {
    (if known==0 {Kind::Unresolved} else if controlled!=0 {Kind::Controlled} else {
        match (proximity,motion) {(1,_)=>Kind::Approaching,(2,_)=>Kind::Near,(_,1)=>Kind::Moving,(_,2)=>Kind::Stationary,_=>Kind::Unknown}
    }) as u32
}
#[no_mangle]
pub extern "C" fn position_match(x:i32,y:i32,px:i32,py:i32)->u32 {
    u32::from(x.abs_diff(px)<=5 && y.abs_diff(py)<=2)
}
#[no_mangle]
pub extern "C" fn motion_hits(hits:u32,same:u32,dx:i32,dp:i32)->u32 {
    if same==0 {0} else if dx!=0 && dp!=0 && dx.signum()!=dp.signum(){0}
    else if dx!=0 && dp!=0 && dx.abs_diff(dp)<=8 {hits.saturating_add(1)} else {hits}
}
#[no_mangle]
pub extern "C" fn fresh(now:u32,frame:u32)->u32 {u32::from(frame<=now && now-frame<=5)}
#[cfg(test)]
mod tests {
use super::*;
#[test] fn classification(){for (k,c,m,p,w) in [(0,0,1,1,1),(1,1,1,1,2),(1,0,1,1,3),(1,0,1,2,4),(1,0,1,0,5),(1,0,2,0,6),(1,0,0,0,0)] {assert_eq!(recognize(k,c,m,p),w);}}
#[test] fn positions(){assert_eq!(position_match(128,108,123,110),1);assert_eq!(position_match(128,108,122,110),0);assert_eq!(position_match(128,108,128,111),0);}
#[test] fn continuity(){assert_eq!(motion_hits(0,1,5,5),1);assert_eq!(motion_hits(1,1,5,5),2);assert_eq!(motion_hits(2,1,-5,5),0);assert_eq!(motion_hits(2,0,5,5),0);assert_eq!(motion_hits(2,1,0,0),2);}
#[test] fn freshness(){assert_eq!(fresh(20,15),1);assert_eq!(fresh(20,14),0);assert_eq!(fresh(20,21),0);}
}

 // Bounded, integer, horizontal projection. 0=hold, 1=left, 2=right.
 // Packed result: low two bits action; remaining bits predicted squared-distance gain.
 // Observational only; no controller side effects.
 #[no_mangle]
 pub extern "C" fn defend(px:i32,py:i32,ox:i32,oy:i32,vx:i32,vy:i32,step:i32)->u32 {
     if ![px,py,ox,oy].iter().all(|v|(0..=255).contains(v)) || !(-16..=16).contains(&vx) || !(-16..=16).contains(&vy) || !(1..=8).contains(&step) {return 0}
     let dist=|x:i32,y:i32| {let dx=x-(ox+vx);let dy=y-(oy+vy);dx*dx+dy*dy};
     let baseline=dist(px,py);
     let mut best=baseline;let mut action=0;
     for (a,x) in [(1,px-step),(2,px+step)] {
         if (0..=255).contains(&x) {let score=dist(x,py);if score>best {best=score;action=a}}
     }
     if best-baseline<16 {return 0}
     ((best-baseline) as u32)<<2 | action
 }
 #[no_mangle]
 pub extern "C" fn separation_gain(px:i32,py:i32,ox:i32,oy:i32,qx:i32,qy:i32,tx:i32,ty:i32)->i32 {
     if ![px,py,ox,oy,qx,qy,tx,ty].iter().all(|v|(0..=255).contains(v)){return i32::MIN}
     let sq=|a:i32,b:i32|a*a+b*b;
     sq(qx-tx,qy-ty)-sq(px-ox,py-oy)
 }
 #[cfg(test)]
 mod defense_tests {
 use super::*;
 #[test] fn directions(){assert_eq!(defend(100,100,120,100,-2,0,4)&3,1);assert_eq!(defend(100,100,80,100,2,0,4)&3,2);}
 #[test] fn bounds(){assert_eq!(defend(0,0,20,0,0,0,4),0);assert_eq!(defend(100,100,120,100,17,0,4),0);assert_eq!(defend(100,100,120,100,0,0,9),0);}
 #[test] fn endpoints(){assert_eq!(separation_gain(100,100,120,100,96,100,118,100),84);assert_eq!(separation_gain(100,100,120,100,104,100,118,100),-204);assert_eq!(separation_gain(-1,0,0,0,0,0,0,0),i32::MIN);}
 }

pub mod memory {
    // AV-323R: retain all resident receipts, but use fuller generations in the opt-in host path.
    pub const TARGET_ROWS: u32 = 512;
    pub const MAX_GENERATIONS: u32 = 64;

    #[derive(Clone, Debug, PartialEq, Eq)]
    pub struct Receipt { pub actor:u8, pub frame:u32, pub sequence:u32, pub primitive:u8, pub result:i32 }
    #[derive(Clone, Debug, PartialEq, Eq)]
    pub struct Generation { number:u32, receipts:Vec<Receipt> }
    impl Generation {pub fn number(&self)->u32{self.number} pub fn receipts(&self)->&[Receipt]{&self.receipts}}
    #[derive(Default)]
    pub struct Ledger { sealed:Vec<Generation>, open:Vec<Receipt>, sealed_counts:[u32;3] }
    impl Ledger {
      pub fn append(&mut self,r:Receipt)->bool {
        if r.actor>2 || r.primitive>3 || self.open.len()>=1024 || self.sealed.len()>=64 ||
           self.open.last().is_some_and(|p|r.sequence<=p.sequence || r.frame<p.frame) ||
           self.open.is_empty() && self.sealed.last().and_then(|g|g.receipts.last()).is_some_and(|p|r.sequence<=p.sequence || r.frame<p.frame) {return false}
        self.open.push(r);true
      }
      pub fn seal(&mut self)->bool {
        if self.open.is_empty() || self.sealed.len()>=64{return false}
        for r in &self.open { self.sealed_counts[r.actor as usize]+=1; }
        self.sealed.push(Generation{number:self.sealed.len() as u32,receipts:std::mem::take(&mut self.open)});true
      }
      pub fn sealed(&self)->&[Generation]{&self.sealed}
      pub fn pending(&self)->usize{self.open.len()}
      pub fn sealed_count(&self,actor:u32)->u32 { self.sealed_counts.get(actor as usize).copied().unwrap_or(0) }
    }
}
thread_local! {static LEDGER:std::cell::RefCell<memory::Ledger>=std::cell::RefCell::new(memory::Ledger::default());}
#[no_mangle]
pub extern "C" fn memory_append(actor:u32,frame:u32,sequence:u32,primitive:u32,result:i32)->u32 {
 if actor>2||primitive>3{return 0}
 LEDGER.with(|l|u32::from(l.borrow_mut().append(memory::Receipt{actor:actor as u8,frame,sequence,primitive:primitive as u8,result})))
}
#[no_mangle]
pub extern "C" fn memory_seal()->u32 {LEDGER.with(|l|u32::from(l.borrow_mut().seal()))}
#[no_mangle]
pub extern "C" fn memory_generations()->u32 {LEDGER.with(|l|l.borrow().sealed().len() as u32)}
#[no_mangle]
pub extern "C" fn memory_pending()->u32 {LEDGER.with(|l|l.borrow().pending() as u32)}
#[no_mangle]
pub extern "C" fn memory_count(g:u32,actor:u32)->u32 {
 if actor>2{return 0}
 LEDGER.with(|l|l.borrow().sealed().get(g as usize).map_or(0,|s|s.receipts().iter().filter(|r|r.actor as u32==actor).count() as u32))
}
#[cfg(test)]
mod memory_tests {
 use super::memory::*;
 fn r(actor:u8,frame:u32,sequence:u32)->Receipt{Receipt{actor,frame,sequence,primitive:0,result:1}}
 #[test] fn immutable_inheritance(){let mut l=Ledger::default();assert!(l.append(r(0,1,1)));assert!(l.append(r(1,2,2)));assert!(l.seal());let frozen=l.sealed()[0].clone();assert!(!l.append(r(0,2,2)));assert!(!l.append(r(0,1,3)));assert!(l.append(r(2,3,3)));assert!(l.seal());assert_eq!(l.sealed()[0],frozen);assert_eq!(l.sealed()[1].number(),1);assert!(!l.seal());}
 #[test] fn capacity(){let mut l=Ledger::default();for i in 0..1024{assert!(l.append(r(0,i,i)));}assert!(!l.append(r(0,1024,1024)));assert!(l.seal());assert!(!l.append(r(3,1025,1025)));}
}

#[derive(Default)]
struct IdentityState { scope:u32, last:Option<u32>, prior:Option<(u32,u32,u32,i32,i32)>, hits:u32, kind:u32, id:u32 }
impl IdentityState {
 fn update(&mut self,scope:u32,frame:u32,valid:u32,id:u32,tile:u32,attr:u32,x:i32,px:i32)->u32 {
  if scope==0 { *self=Self::default();return 0 }
  if self.scope!=scope||self.last.is_some_and(|f|frame<f){*self=Self{scope,..Self::default()};}
  if self.last==Some(frame){return self.kind}
  self.last=Some(frame);
  if valid!=1||id>63||tile>255||attr>255||!(0..=255).contains(&x)||!(0..=255).contains(&px){self.prior=None;self.hits=0;self.kind=if valid==2{2}else{0};return self.kind}
  self.hits=match self.prior {Some((i,t,a,old_x,old_px)) if (i,t,a)==(id,tile,attr)=>motion_hits(self.hits,1,x-old_x,px-old_px),_=>0};
  self.prior=Some((id,tile,attr,x,px));self.id=id;self.kind=if self.hits>=2{3}else{1};self.kind
 }
}
thread_local!{static IDENTITY:std::cell::RefCell<IdentityState>=std::cell::RefCell::new(IdentityState::default());}
#[no_mangle]
pub extern "C" fn identity_step(scope:u32,frame:u32,valid:u32,id:u32,tile:u32,attr:u32,x:i32,px:i32)->u32{IDENTITY.with(|s|s.borrow_mut().update(scope,frame,valid,id,tile,attr,x,px))}
#[no_mangle]
pub extern "C" fn identity_hits()->u32{IDENTITY.with(|s|s.borrow().hits)}
#[cfg(test)]
mod identity_tests {
 use super::*;
 #[test]fn boundaries(){let mut s=IdentityState::default();assert_eq!(s.update(1,1,1,0,1,0,120,120),1);assert_eq!(s.update(1,2,1,0,1,0,125,125),1);assert_eq!(s.update(1,3,1,0,1,0,130,130),3);assert_eq!(s.update(1,3,1,0,1,0,130,130),3);assert_eq!(s.hits,2);assert_eq!(s.update(1,4,2,0,0,0,0,0),2);assert_eq!(s.update(2,5,1,0,1,0,135,135),1);assert_eq!(s.update(0,0,0,0,0,0,0,0),0);}
}

#[no_mangle]
pub extern "C" fn survival_score(verified:u32,outcome:u32,frames:u32,losses:u32)->i32 {
 if verified!=1 || !(1..=2).contains(&outcome) || frames==0 || frames>3600 || losses>255 {return i32::MIN}
 if outcome==2 || losses>0 {return -10000-(losses as i32)*100}
 frames as i32
}
#[cfg(test)]
mod survival_tests {
 use super::*;
 #[test]fn priority(){for f in 1..=3600 {assert!(survival_score(1,2,f,0)<0);assert!(survival_score(1,1,f,1)<0);assert_eq!(survival_score(1,1,f,0),f as i32);}}
 #[test]fn invalid(){for (v,o,f,l) in [(0,1,60,0),(1,0,60,0),(1,1,0,0),(1,1,3601,0),(1,1,60,256)]{assert_eq!(survival_score(v,o,f,l),i32::MIN);}}
}

 // Action IDs 0=HOLD, 1=LEFT, 2=RIGHT; 3=ABSTAIN.
 // All scores are qualified predictions, not observed survival outcomes.
 #[no_mangle]
 pub extern "C" fn arbitrate(mask:u32, risk_mask:u32, hold:i32,left:i32,right:i32)->u32 {
    if mask&!7!=0 || risk_mask&!7!=0 || mask&1==0 || risk_mask&1!=0 {return 3}
    let scores=[hold,left,right];
    if !(-3600..=3600).contains(&hold) {return 3}
    let mut best=0;
    for i in 1..3 {
      if mask&(1<<i)!=0 && risk_mask&(1<<i)==0 && (-3600..=3600).contains(&scores[i]) && scores[i]>scores[best] {best=i;}
    }
    best as u32
 }
 #[cfg(test)]
 mod arbitration_tests {
 use super::*;
 #[test] fn precedence(){assert_eq!(arbitrate(7,2,0,100,20),2);assert_eq!(arbitrate(7,0,0,20,20),1);assert_eq!(arbitrate(7,0,20,20,20),0);assert_eq!(arbitrate(6,0,0,100,100),3);assert_eq!(arbitrate(7,1,0,100,100),3);assert_eq!(arbitrate(7,0,0,i32::MAX,-1),0);}
 #[test] fn masks(){for m in 0..8 {for r in 0..8 {let a=arbitrate(m,r,0,1,2);if a<3{assert_ne!(m&(1<<a),0);assert_eq!(r&(1<<a),0);}}}}
 }

 // Descriptive separation outcome, never a causal survival reward.
 // 0 unqualified, 1 reduced, 2 unchanged, 3 increased.
 #[no_mangle]
 pub extern "C" fn effect_class(qualified:u32,gain:i32)->u32 {
   if qualified!=1 || !(-130050..=130050).contains(&gain){return 0}
   if gain<0{1}else if gain==0{2}else{3}
 }
 #[cfg(test)]
 mod effect_tests {
 use super::*;
 #[test]fn signs(){assert_eq!(effect_class(0,84),0);assert_eq!(effect_class(1,-204),1);assert_eq!(effect_class(1,0),2);assert_eq!(effect_class(1,84),3);assert_eq!(effect_class(1,i32::MIN),0);}
 }

 // Read-only sealed receipt access. No import or mutation of live ledger.
 #[no_mangle]
 pub extern "C" fn memory_generation_len(g:u32)->u32 {LEDGER.with(|l|l.borrow().sealed().get(g as usize).map_or(0,|s|s.receipts().len() as u32))}
 #[no_mangle]
 pub extern "C" fn memory_receipt_field(g:u32,i:u32,field:u32)->i64 {
 LEDGER.with(|l|{let l=l.borrow();let Some(r)=l.sealed().get(g as usize).and_then(|s|s.receipts().get(i as usize))else{return i64::MIN};match field{0=>r.actor as i64,1=>r.frame as i64,2=>r.sequence as i64,3=>r.primitive as i64,4=>r.result as i64,_=>i64::MIN}})
 }
 #[no_mangle]
 pub extern "C" fn memory_receipt_valid(actor:u32,primitive:u32,result:i32)->u32{u32::from(actor<=2&&primitive<=3&&result>0)}
 #[cfg(test)]
 mod archive_tests{use super::*;#[test]fn archive_domains(){assert_eq!(memory_receipt_valid(2,3,1),1);assert_eq!(memory_receipt_valid(3,3,1),0);assert_eq!(memory_receipt_valid(0,4,1),0);assert_eq!(memory_receipt_valid(0,0,0),0);}}

#[no_mangle]
pub extern "C" fn cartridge_evidence(same_rom:u32,valid:u32,actor:u32,rows:u32)->u32 {
 if same_rom!=1 || valid!=1 || actor>2 || rows==0 || rows>65536 {0} else {1}
}
#[cfg(test)]
mod cartridge_tests {use super::*;#[test]fn isolation(){for a in 0..3{assert_eq!(cartridge_evidence(1,1,a,32),1);assert_eq!(cartridge_evidence(0,1,a,32),0);assert_eq!(cartridge_evidence(1,0,a,32),0);}assert_eq!(cartridge_evidence(1,1,3,32),0);assert_eq!(cartridge_evidence(1,1,0,0),0);assert_eq!(cartridge_evidence(1,1,0,65537),0);}}

 // Packed state: low nibble budget, bit 4 qualifying-window history.
 #[no_mangle]
 pub extern "C" fn fast_budget_step(budget:u32,good:u32,enabled:u32,speed:u32,interval_us:u32,fps_milli:u32,yields:u32)->u32 {
 if !(9..=12).contains(&budget)||good>1||enabled!=1||speed!=4{return 9}
 if interval_us>22000||fps_milli>=228000{return budget.saturating_sub(1).max(9)}
 if interval_us<=18000&&fps_milli<204000&&yields>0 {
 if good==1{return (budget+1).min(12)}return budget|16
 } budget
 }
 #[cfg(test)]
 mod fast_budget_tests {use super::*;#[test]fn bounds(){for b in 9..=12 {for g in 0..=1 {for i in [0,18000,18001,22000,22001] {for f in [0,203999,204000,227999,228000] {for y in 0..=1 {let q=fast_budget_step(b,g,1,4,i,f,y);assert!((9..=12).contains(&(q&15)));assert!(q>>4<=1);}}}}}assert_eq!(fast_budget_step(9,0,1,4,16700,135000,1),25);assert_eq!(fast_budget_step(9,1,1,4,16700,135000,1),10);assert_eq!(fast_budget_step(12,1,1,8,16700,135000,1),9);}}

// AV-316R: constant-time sealed receipt totals; pending receipts excluded.
#[no_mangle]
pub extern "C" fn memory_total(actor:u32)->u32 {LEDGER.with(|l|l.borrow().sealed_count(actor))}
#[cfg(test)]
mod av316_tests {
 use super::memory::*;
 #[test] fn totals_match_frozen_generations(){
 let mut l=Ledger::default();
 for g in 0..64u32 {for i in 0..1024u32 {let seq=g*1024+i;assert!(l.append(Receipt{actor:(seq%3) as u8,frame:seq,sequence:seq,primitive:0,result:1}));} assert!(l.seal());for a in 0..3 {assert_eq!(l.sealed_count(a),l.sealed().iter().flat_map(|g|g.receipts()).filter(|r|r.actor as u32==a).count() as u32);}}
 assert_eq!((0..3).map(|a|l.sealed_count(a)).sum::<u32>(),65536);assert_eq!(l.sealed_count(3),0);assert!(!l.seal());assert!(!l.append(Receipt{actor:0,frame:65536,sequence:65536,primitive:0,result:1}));assert_eq!((0..3).map(|a|l.sealed_count(a)).sum::<u32>(),65536);
 }
 #[test] fn pending_excluded(){let mut l=Ledger::default();assert!(l.append(Receipt{actor:1,frame:1,sequence:1,primitive:0,result:1}));assert_eq!(l.sealed_count(1),0);assert!(l.seal());assert_eq!(l.sealed_count(1),1);assert!(!l.seal());assert_eq!(l.sealed_count(1),1);}
}

// AV-323R: advisory admission capacity, no reclamation or authority change.
#[no_mangle]
pub extern "C" fn memory_target_rows()->u32 {memory::TARGET_ROWS}
#[no_mangle]
pub extern "C" fn memory_remaining_rows()->u32 {LEDGER.with(|l|{let l=l.borrow();(memory::MAX_GENERATIONS-l.sealed().len() as u32)*1024-l.pending() as u32})}
#[cfg(test)]
mod av323_tests {
 use super::memory::*;
 #[test] fn fuller_generations_preserve_order_and_extend_intake(){let mut l=Ledger::default();for seq in 0..(64*TARGET_ROWS){assert!(l.append(Receipt{actor:(seq%3) as u8,frame:seq,sequence:seq,primitive:0,result:1}));if l.pending()==TARGET_ROWS as usize{assert!(l.seal());}}assert_eq!(l.sealed().len(),64);assert_eq!(l.sealed().iter().map(|g|g.receipts().len()).sum::<usize>(),32768);assert_eq!((0..3).map(|a|l.sealed_count(a)).sum::<u32>(),32768);assert!(!l.append(Receipt{actor:0,frame:32768,sequence:32768,primitive:0,result:1}));for (i,r) in l.sealed().iter().flat_map(|g|g.receipts()).enumerate(){assert_eq!(r.sequence,i as u32);}}
}

// AV-383S: fixed-capacity staged input/output, no raw caller pointers.
// Thread-local scratch, not an authority or persistent memory store.
const AV383_CAP: usize = 256;
#[derive(Clone, Copy)]
struct Av383Input { op:u32, a:u32, b:u32, c:i32, d:i32 }
thread_local! {
    static AV383: std::cell::RefCell<([Option<Av383Input>;AV383_CAP],[u32;AV383_CAP],usize)> =
        std::cell::RefCell::new(([None;AV383_CAP],[0;AV383_CAP],0));
}
#[no_mangle]
pub extern "C" fn av383_reset() { AV383.with(|s| *s.borrow_mut()=([None;AV383_CAP],[0;AV383_CAP],0)); }
#[no_mangle]
pub extern "C" fn av383_stage(i:u32,op:u32,a:u32,b:u32,c:i32,d:i32)->u32 {
    if i as usize>=AV383_CAP || op>3 {return 0}
    AV383.with(|s|{let mut s=s.borrow_mut();s.0[i as usize]=Some(Av383Input{op,a,b,c,d});s.2=0;});1
}
#[no_mangle]
pub extern "C" fn av383_execute(n:u32)->u32 {
    AV383.with(|s|{let mut s=s.borrow_mut();s.2=0;
        if n==0 || n as usize>AV383_CAP || s.0[..n as usize].iter().any(Option::is_none){return 0}
        for i in 0..n as usize {let v=s.0[i].take().unwrap();s.1[i]=match v.op {
            0=>fresh(v.a,v.b),1=>position_match(v.a as i32,v.b as i32,v.c,v.d),
            2=>motion_hits(v.a,v.b,v.c,v.d),_=>recognize(v.a,v.b,v.c as u32,v.d as u32)
        };}
        s.2=n as usize;n
    })
}
#[no_mangle]
pub extern "C" fn av383_result(i:u32)->u32 {AV383.with(|s|{let s=s.borrow();if (i as usize)<s.2 {s.1[i as usize]} else {0}})}
#[no_mangle]
pub extern "C" fn av383_result_count()->u32 {AV383.with(|s|s.borrow().2 as u32)}
#[cfg(test)]
mod av383_tests {
 use super::*;
 #[test] fn batch_matches_scalar_and_consumes_inputs(){
 av383_reset();assert_eq!(av383_stage(0,0,20,15,0,0),1);assert_eq!(av383_stage(1,1,10,10,10,10),1);
 assert_eq!(av383_stage(2,2,1,1,5,5),1);assert_eq!(av383_stage(3,3,1,0,1,1),1);
 assert_eq!(av383_execute(4),4);assert_eq!((0..4).map(|i| av383_result(i)).collect::<Vec<_>>(),vec![1,1,2,3]);
 assert_eq!(av383_execute(4),0);assert_eq!(av383_result_count(),0);
 }
 #[test] fn rejects_missing_invalid_and_oversize(){
 av383_reset();assert_eq!(av383_stage(256,0,0,0,0,0),0);assert_eq!(av383_stage(0,4,0,0,0,0),0);
 assert_eq!(av383_execute(257),0);assert_eq!(av383_execute(1),0);assert_eq!(av383_result_count(),0);
 }
}

// AV-384S: experimental fixed linear-memory interface, 256 x five words.
// Host may write only input region and read output region; never used for authority.
const AV384_CAP: usize = 256;
thread_local! {
 static AV384_IN: std::cell::UnsafeCell<[u32; AV384_CAP*5]> = const { std::cell::UnsafeCell::new([0;AV384_CAP*5]) };
 static AV384_OUT: std::cell::UnsafeCell<[u32; AV384_CAP]> = const { std::cell::UnsafeCell::new([0;AV384_CAP]) };
}
#[no_mangle]
pub extern "C" fn av384_input_ptr()->*mut u32 { AV384_IN.with(|p|p.get().cast::<u32>()) }
#[no_mangle]
pub extern "C" fn av384_output_ptr()->*const u32 { AV384_OUT.with(|p|p.get().cast::<u32>()) }
#[no_mangle]
pub extern "C" fn av384_execute(n:u32)->u32 {
 if n==0 || n as usize>AV384_CAP {return 0}
 AV384_IN.with(|input| AV384_OUT.with(|output| {
 // Synchronous execution; fixed thread-local disjoint arrays, no host callback.
 let input=unsafe{&*input.get()};let output=unsafe{&mut *output.get()};
 output.fill(0);
 if input[..n as usize*5].chunks_exact(5).any(|r|r[0]>3){return 0}
 for (i,r) in input[..n as usize*5].chunks_exact(5).enumerate(){
 output[i]=match r[0]{0=>fresh(r[1],r[2]),1=>position_match(r[1] as i32,r[2] as i32,r[3] as i32,r[4] as i32),2=>motion_hits(r[1],r[2],r[3] as i32,r[4] as i32),_=>recognize(r[1],r[2],r[3],r[4])};
 }
 n
 }))
}
#[cfg(test)]
mod av384_tests{
 use super::*;
 #[test] fn fixed_buffers_match_scalar(){
 AV384_IN.with(|p|unsafe{(&mut *p.get())[..10].copy_from_slice(&[0,20,15,0,0,2,1,1,5,5])});
 assert_eq!(av384_execute(2),2);
 AV384_OUT.with(|p|unsafe{assert_eq!((*p.get())[0],1);assert_eq!((*p.get())[1],2)});
 assert_eq!(av384_execute(257),0);
 AV384_IN.with(|p|unsafe{(*p.get())[0]=4});assert_eq!(av384_execute(1),0);
 }
}

// Offline ordinal receipt ancestry qualification.
pub mod ordinal_batch;
