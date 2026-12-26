# -*- coding: utf-8 -*-
# 新規103問のうち多段の算術を含むものを，問題文の条件から独立に計算し直す
import math
from fractions import Fraction as F
ok=[];ng=[]
def chk(tid,label,got,want,tol=0.005):
    good = abs(got-want) <= tol*max(1.0,abs(want))
    (ok if good else ng).append(f"{tid} {label}: 計算={got!r} 解答={want!r}")

# OGE-01 キアズマ
chk('OGE-01','(2)',1800/50,36); chk('OGE-01','(3)',600/50/12,1.0)
m=10*2/(3+1); chk('OGE-01','(4) 雌',3*m,15)
# OGE-05 連鎖トランスで正常な子
g={'AB':0.2,'Ab':0.3,'aB':0.3,'ab':0.2}
pa=g['aB']+g['ab']; pb=g['Ab']+g['ab']
chk('OGE-05','(3)',1-pa**2-pb**2+g['ab']**2,0.54)
# OGE-06 混合四量体
chk('OGE-06','(1)',(1/2)**4,1/16); chk('OGE-06','(4)',(2/3)**4,16/81)
# OGE-07 遺伝子数
chk('OGE-07','(2)',math.log(2/512)/math.log(1/4),4)
# OGE-08 LOD
n,k,th=8,1,0.1
Lk=th**k*(1-th)**(n-k); Lu=0.5*Lk+0.5*(th**(n-k)*(1-th)**k); L0=0.5**n
chk('OGE-08','(1)',math.log10(Lk/L0),1.09,0.01)
chk('OGE-08','(2)',math.log10(Lu/L0),0.787,0.01)
chk('OGE-08','(3)',math.log10(Lk/L0)-math.log10(Lu/L0),0.301,0.01)
# OGE-09 χ2
chk('OGE-09','(2)',(15-25)**2/25+(48-50)**2/50+(37-25)**2/25,9.84)
# OGE-13 組換え価
chk('OGE-13','(3)',2*2.0e5/1.0e8*100,0.40)
# OGE-15 ゲノムサイズ
chk('OGE-15','(1)',110/10000,0.011); chk('OGE-15','(2)',55/0.011,5.0e3,0.02)
chk('OGE-15','(3)',(55-5-10)/0.011,3.6e3,0.02)
# OEV-01 いとこ婚
q=1e-3; Fc=1/16; c=0.008
aff_c=Fc*q+(1-Fc)*q*q; aff_n=q*q
tot=(1-c)*aff_n+c*aff_c
chk('OEV-01','(1)',aff_n,1.0e-6); chk('OEV-01','(2)',aff_c,6.34e-5,0.01)
chk('OEV-01','(2)倍',aff_c/aff_n,63,0.02); chk('OEV-01','(3)',tot,1.50e-6,0.01)
chk('OEV-01','(4)',c*aff_c/tot,0.34,0.02)
# OEV-02 ワーランド
q1,q2,N=0.20,0.020,1e4
chk('OEV-02','(1)',N*q1**2+N*q2**2,404)
qb=(q1+q2)/2; chk('OEV-02','(2)',qb,0.11); chk('OEV-02','(3)',2*N*qb**2,242)
V=((q1-qb)**2+(q2-qb)**2)/2; chk('OEV-02','(4)V',V,0.0081); chk('OEV-02','(4)人',2*N*(qb**2+V),404)
# OEV-03 X連鎖
chk('OEV-03','(3)',3*2.0e-5,6.0e-5)
# OMB-01 テロメア
chk('OMB-01','(2)',10000/100,100)
# OMB-02 Tm
chk('OMB-02','X',69.3+0.41*40,85.7); chk('OMB-02','Y',69.3+0.41*60,93.9)
# OMB-04 フレームシフト
chk('OMB-04','(3)',(61/64)**20,0.38,0.02)
# OMB-07 人工塩基
chk('OMB-07','(1)',6**3,216); chk('OMB-07','(2)',6**3-4**3,152)
# OBC-01 ジスルフィド
chk('OBC-01','(1)',250/50,5)
# OBC-04 ΔG
chk('OBC-04','(2)',2.58*math.log(0.10),-5.94,0.01)
# OBC-05 TPI
chk('OBC-05','(2)',1*2-2,0)
# OCB-07 耐性クローン
chk('OCB-07','(4)単剤',1e12*1e-7,1e5,0.01); chk('OCB-07','(4)2剤',1e12*1e-14,1e-2,0.01)
# OMI-01 パスツール
chk('OMI-01','(2)',F(2,30),F(1,15))
# OMI-02 分節
chk('OMI-02','(1)',2**8,256)
# OX-01 DNA長
per=2*3.2e9*0.34e-9; chk('OX-01','(1)',per,2.2,0.01)
tot_m=per*5e13; chk('OX-01','(2)',tot_m,1.1e14,0.01)
chk('OX-01','(3)',tot_m/(2*1.5e11),3.6e2,0.02)
# BGE-01 HLA
chk('BGE-01','(1)',2*2,4); chk('BGE-01','(2)',0.5*0.5,0.25); chk('BGE-01','(3)',2*0.25,0.5)
# BGE-02 DNA型
chk('BGE-02','(4)',0.10**5,1.0e-5,0.01)
# BGE-04 倍数体
chk('BGE-04','(1)x',42/6,7); chk('BGE-04','(1)n',42/2,21); chk('BGE-04','(3)',21+7,28)
# BGE-08 四点条件
d={('A','B'):3,('A','C'):5,('A','D'):8,('B','C'):6,('B','D'):9,('C','D'):5}
chk('BGE-08','(1)AB|CD',d[('A','B')]+d[('C','D')],8)
chk('BGE-08','(1)AC|BD',d[('A','C')]+d[('B','D')],14)
chk('BGE-08','(1)AD|BC',d[('A','D')]+d[('B','C')],14)
a=(d[('A','B')]+(d[('A','C')]-d[('B','C')]))/2; chk('BGE-08','(3)',a,1)
# BGE-09 二項
chk('BGE-09','(1)',6*(F(1,2)**4),F(3,8))
chk('BGE-09','(2)',4*(F(3,4)**3)*F(1,4),F(27,64))
chk('BGE-09','(3)',1-F(3,4)**4,F(175,256))
# BBC-01 リン酸
chk('BBC-01','(2)',10**(7.4-7.2),1.6,0.02)
chk('BBC-01','(3)下',7.2-1,6.2); chk('BBC-01','(3)上',7.2+1,8.2)
# BBC-02 キモトリプシン
pep=['Ala','Phe','Gly','Trp','Ser','Tyr','Lys']
cuts=[i for i,a in enumerate(pep) if a in ('Phe','Trp','Tyr') and i<len(pep)-1]
chk('BBC-02','(1)',len(cuts)+1,4)
tryp=[i for i,a in enumerate(pep) if a in ('Lys','Arg') and i<len(pep)-1]
chk('BBC-02','(3)',len(tryp)+1,1)
# BBC-03 グリコーゲン
chk('BBC-03','(1)',5.5e4/13,4.2e3,0.02)
# BMB-01 アガロース
slope=(math.log10(1)-math.log10(10))/(4.0-1.0); chk('BMB-01','(1)',slope,-1/3)
chk('BMB-01','(2)',10**(1+slope*(2.5-1.0)),3.2,0.02)
# BMB-02 SDS-PAGE
s2=(math.log10(10)-math.log10(100))/(6.0-2.0); chk('BMB-02','(1)',10**(2+s2*(4.0-2.0)),32,0.02)
# BMB-04 縮重
chk('BMB-04','(1)',1*1*2*2*2,8); chk('BMB-04','(3)',1*1*2*2*1,4)
# OLG-02 四倍体
from math import comb
tot_g=comb(4,2); chk('OLG-02','(1)AA',comb(2,2)*comb(2,0),1)
chk('OLG-02','(1)Aa',comb(2,1)*comb(2,1),4); chk('OLG-02','(1)aa',comb(2,0)*comb(2,2),1)
chk('OLG-02','(2)',F(1,tot_g)**2,F(1,36))
chk('OLG-02','(3)',(1-F(1,36))/F(1,36),35)
# OLP-01 浸透圧
chk('OLP-01','(1)',2*140+5.0+5.0,290); chk('OLP-01','(4)',310-290,20)
# OLE-01 エネルギー効率
e1=900*0.50; e2=e1*0.39; e3=e2*0.28
chk('OLE-01','(1)',e1,450); chk('OLE-01','(2)',e2,176,0.01); chk('OLE-01','(3)',e3,49.1,0.01)
chk('OLE-01','(4)純',e3/e2*100,28.0,0.01); chk('OLE-01','(4)生態',e3/900*100,5.46,0.01)
# OLB-01 窒素固定
natp=1000/507; nn2=3.00/28.0
chk('OLB-01','(1)ATP',natp,1.97,0.01); chk('OLB-01','(1)N2',nn2,0.107,0.01)
lim='N2' if nn2 < natp/16 else 'ATP'; (ok if lim=='N2' else ng).append(f"OLB-01 (2) 律速={lim} 解答=N2")
chk('OLB-01','(3)',2*nn2*17.0,3.6,0.02)
# IBO-01 転写時間
chk('IBO-01','(1)',2400/2.5/60,16); chk('IBO-01','(2)',(2400-14)/2400*100,99.4,0.01)
# IBO-02 PAM
seq='ATGCCTGAAGCTTCAGGTCCAGGAAC'
pams=[(i+1,i+3) for i in range(len(seq)-2) if seq[i+1]=='G' and seq[i+2]=='G']
(ok if pams==[(15,17),(21,23)] else ng).append(f"IBO-02 (1) 計算={pams} 解答=[(15,17),(21,23)]")
cut=15-4  # PAM開始15 → 直前14が1番目，4番目は11 → 11と12の間
(ok if cut==11 else ng).append(f"IBO-02 (2) 切断={cut}と{cut+1}の間 解答=11と12の間")
# IBO-03 N:P
n_u=280/14; p_u=31/31
chk('IBO-03','(1)N',n_u,20); chk('IBO-03','(1)P',p_u,1.0); chk('IBO-03','(2)',n_u/p_u,20)
print(f"一致 {len(ok)} / 不一致 {len(ng)}")
for x in ng: print("  NG:",x)
