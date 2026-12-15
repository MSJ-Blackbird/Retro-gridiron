// v3.3: low-res players stored as text grids (no image file). Original Retro Gridiron art.
// Each frame is [x, y, row, row, ...] placed inside a 34x34 cell; '.' is empty. Edit a row to change a frame.
//  H helmet  h helmet shadow  G/g facemask  F skin (face and arms)
//  J jersey  S near sleeve  N jersey shadow / far sleeve
//  P near leg  p far leg  o pants seam  K near sock  k far sock  Y shoe
//  B/b ball (frames that hold the ball draw it themselves)   W/w white  a faded white  x ground shadow
// RGS.get(team, away, skin, no, pose, mir) -> {c: canvas, ox, oy, hand, ball}. SCALE sets how big a grid pixel is.
(()=>{
const CELL=34,SCALE=2,SW=CELL*SCALE,SH=CELL*SCALE,OX=17*SCALE,OY=31*SCALE;
const ART={
stand:[
 [12,13,"...HHHH.","..HHHHHH",".HHHHHFG",".HhHHFFG","..hhHHgG","NJJJJJ..","NJJJSJ..","NJJJJS..","NJJJJS..","NNNNNF..",".PPPPF..",".ppPP...",".ppPP...",".ppPP...",".ppPP...",".kkKK...",".kkKK...",".YYYYY.."]
],
ready:[
 [12,14,"....HHHH.","...HHHHHH","..HHHHHFG","..HhHHFFG","...hhHHgG",".NJJJJJ..",".NJJJSJ..",".NJJJJS..",".NJJJJS..",".PPPPNNF.",".ppPPF.F.",".pp.PP...","pp..PP...","pp...PP..","kk..KK...","kk..KK...","YYY.YYY.."]
],
lineStance:[
 [9,20,"............HHHH.","...........HHHHHH",".PPPNNNNNNHHHHHFG",".PPPJJJJJJHhHHFFG",".PPPJJJJJS.hhHHgG",".pPPJJJJJS.......","pp.PPP...NS......","pp...PP..FS......","kk..KK...FF......","kk..KK...FF......","YYY.YYY...F......"]
],
qbSet:[
 [11,13,"....HHHH...","...HHHHHH..","..HHHHHFG..","..HhHHFFG..","...hhHHgG..",".NJJJJJ....",".NJJJSJ....",".NJJJJS.BBb",".NJJJJSFbBB",".NNNNNNF...","..PPPP.....","..ppPP.....","..pp.PP....",".pp..PP....",".pp...PP...","kk....KK...","kk....KK...","YYY...YYY.."]
],
catch:[
 [11,12,"....HHHF.","...HHHHFH","..HHHHFFG","..HhHHSFG","...hhHSgG",".NJJJSJ..",".NJJJSJ..",".NJJJJJ..",".NJJJJJ..",".NNNNNN..","..PPPP...","..ppPP...","..ppPP...",".pp..PP..",".pp..PP..","kk...KK..","kk...KK..","YYY..YYY."]
],
stiffArm:[
 [9,13,".......HHHH....","......HHHHHH...",".....HHHHHFG...",".....HhHHFFG...","......hhHHgG...","....NJJJJJ.....","....NJJJSSSSFFF","....NJJJJJ.....","....NJJJBBb....","....NNNNbBB....","....PPPP.......","....ppPP.......","...pp..PP......","...pp...PP.....","..pp.....PP....","kkk.......KK...","YYY.......KK...","..........YYY.."]
],
juke:[
 [9,14,"....HHHH......","...HHHHHH.....","..HHHHHFG.....","..HhHHFFG.....","...hhHHgG.....","..NJJJJJ......",".FNJJJSJ......","..NJJJSBBb....","..NJJJSbBB....","..NNPPPP......","....ppPP......","...pp..PP.....","...pp...PP....","..pp.....PP...",".kk.......KK..","kk.........KK.","YYY........YYY"]
],
celebrate:[
 [11,12,"F..HHHHHF","F.HHHHHFF",".NHhHHFSG","..NhhHSgG",".NJJJJS..",".NJJJSJ..",".NJJJJJ..",".NJJJJJ..",".NNNNNN..","..PPPP...","..ppPP...","..ppPP...",".pp.PP...",".pp.PP...",".kk.KK...",".kk.KK...",".YYYYYY.."]
],
spike:[
 [11,12,"......BBb","...HHHbBB","..HHHHFH.",".HHHHFFG.",".HhHHSFG.","..hhHSgG.",".NJJSJJ..",".NJJSJJ..",".NJJJJJ..",".NJJJJJ..",".NNNNNNF.","..PPPP...","..ppPP...","..pp.PP..",".pp..PP..",".pp...PP.","kk....KK.","kk....KK.","YYY...YYY"],
 [10,14,"........HHHH.",".......HHHHHH","......HHHHHFG","......HhHHFFG",".......hhHHgG","....NJJJJJ...","....NJJJSJ...","....NJJJJS...","....NJJJJS...","...PPPPNNNS..","...FpPP...F..","..pp..PP...F.","..pp...PP..F.",".pp.....PP...","kk......KK...","kk......KK...","YYY.....YYY.."]
],
kick:[
 [11,13,"...HHHH.....","..HHHHHH....",".HHHHHFG....",".HhHHFFG....","..hhHHgG....",".NJJJJJ.....",".NJJSJJ.....",".NJSJJJ.....","FFSJJJJFF...",".NNNNNN.....","..PPPP..KKK.","..ppPPPPPYYY","..pp........","..pp........","..pp........","..kk........","..kk........","..YYY......."]
],
run:[
 [10,13,"......HHHH.",".....HHHHHH","....HHHHHFG","....HhHHFFG",".....hhHHgG","...NJJJJJ..","...NJJSJJ..","...NJJJSJ..","...NJJJSFF.","..FNNNNNN..","...PPPP....","...ppPP....","..pp..PP...","..pp..PP...",".kk....PP..","kk......KK.","YYY.....KK.","........YYY"],
 [12,14,"....HHHH.","...HHHHHH","..HHHHHFG","..HhHHFFG","...hhHHgG",".NJJJJJ..",".NJJSJJ..",".NJJSJJ..",".NJJSJJ..",".NNNNFN..",".PPPP....",".ppPP....",".kk.PP...","kk..PP...","YYY.KK...","....KK...","....YYY.."],
 [13,13,"...HHHH.","..HHHHHH",".HHHHHFG",".HhHHFFG","..hhHHgG","NJJJJJ..","NJJSJJ..","NJSJJJ..","NJSJJJ..","NNFNNN..","PPPP....","ppPP....","..PPp...","..PP....","..PP....",".KKYY...","KK......","YYY....."],
 [11,13,".....HHHH.","....HHHHHH","...HHHHHFG","...HhHHFFG","....hhHHgG","..NJJJJJ..","..NJJSJJ..","..NJSJJJ..","..NSJJJJ..","..FNNNNN..","..PPPP....","..ppPP....","...PPpp...","...PP.ppp.","..PP...kk.",".KK....kk.","KK.....YYY","YYY......."],
 [10,13,"......HHHH.",".....HHHHHH","....HHHHHFG","....HhHHFFG",".....hhHHgG","...NJJJJJ..","...NJJSJJ..","...NJSJJJ..","...NSJJJJF.","..FFNNNNN..","...PPPP....","...ppPP....","...PPP.....","..PP.ppp...",".KK....pp..","KK......kk.","YYY.....kk.","........YYY"],
 [12,14,"....HHHH.","...HHHHHH","..HHHHHFG","..HhHHFFG","...hhHHgG",".NJJJJJ..",".NJJSJJ..",".NJSJJJ..",".NSJJJJ..",".FNNNNN..",".PPPP....",".pPPP....",".KKpp....","KK..pp...","YYY.kk...","....kk...","....YYY.."],
 [13,13,"...HHHH.","..HHHHHH",".HHHHHFG",".HhHHFFG","..hhHHgG","NJJJJJ..","NJJSJJ..","NJSJJJ..","NJSJJJ..","NNFNNN..","PPPP....","ppPP....",".ppPP...",".pKK....","..KK....",".kYYY...","kk......","YYY....."],
 [11,13,".....HHHH.","....HHHHHH","...HHHHHFG","...HhHHFFG","....hhHHgG","..NJJJJJ..","..NJJSJJ..","..NJJSJJ..","..NJJSJJ..","..NNNNFN..","..PPPP....","..ppPP....","..pp.PPP..","..pp...PP.","..pp...KK.",".kk....KK.","kk.....YYY","YYY......."]
],
carry:[
 [10,13,"......HHHH.",".....HHHHHH","....HHHHHFG","....HhHHFFG",".....hhHHgG","...NJJJJJ..","...NJJSJJ..","...NJJSBBb.","...NJJSbBB.","..FNNNNNN..","...PPPP....","...ppPP....","..pp..PP...","..pp..PP...",".kk....PP..","kk......KK.","YYY.....KK.","........YYY"],
 [12,14,"....HHHH.","...HHHHHH","..HHHHHFG","..HhHHFFG","...hhHHgG",".NJJJJJ..",".NJJSJJ..",".NJJSBBb.",".NJJSbBB.",".NNNNNN..",".PPPP....",".ppPP....",".kk.PP...","kk..PP...","YYY.KK...","....KK...","....YYY.."],
 [13,13,"...HHHH.","..HHHHHH",".HHHHHFG",".HhHHFFG","..hhHHgG","NJJJJJ..","NJJSJJ..","NJJSBBb.","NJJSbBB.","NNNNNN..","PPPP....","ppPP....","..PPp...","..PP....","..PP....",".KKYY...","KK......","YYY....."],
 [11,13,".....HHHH.","....HHHHHH","...HHHHHFG","...HhHHFFG","....hhHHgG","..NJJJJJ..","..NJJSJJ..","..NJJSBBb.","..NJJSbBB.","..NNNNNN..","..PPPP....","..ppPP....","...PPpp...","...PP.ppp.","..PP...kk.",".KK....kk.","KK.....YYY","YYY......."],
 [10,13,"......HHHH.",".....HHHHHH","....HHHHHFG","....HhHHFFG",".....hhHHgG","...NJJJJJ..","...NJJSJJ..","...NJJSBBb.","...NJJSbBB.","...NNNNNN..","...PPPP....","...ppPP....","...PPP.....","..PP.ppp...",".KK....pp..","KK......kk.","YYY.....kk.","........YYY"],
 [12,14,"....HHHH.","...HHHHHH","..HHHHHFG","..HhHHFFG","...hhHHgG",".NJJJJJ..",".NJJSJJ..",".NJJSBBb.",".NJJSbBB.",".NNNNNN..",".PPPP....",".pPPP....",".KKpp....","KK..pp...","YYY.kk...","....kk...","....YYY.."],
 [13,13,"...HHHH.","..HHHHHH",".HHHHHFG",".HhHHFFG","..hhHHgG","NJJJJJ..","NJJSJJ..","NJJSBBb.","NJJSbBB.","NNNNNN..","PPPP....","ppPP....",".ppPP...",".pKK....","..KK....",".kYYY...","kk......","YYY....."],
 [11,13,".....HHHH.","....HHHHHH","...HHHHHFG","...HhHHFFG","....hhHHgG","..NJJJJJ..","..NJJSJJ..","..NJJSBBb.","..NJJSbBB.","..NNNNNN..","..PPPP....","..ppPP....","..pp.PPP..","..pp...PP.","..pp...KK.",".kk....KK.","kk.....YYY","YYY......."]
],
dive:[
 [10,14,"........HHHH...",".......HHHHHH..","......HHHHHFG..","......HhHHFFG..",".......hhHHgG..","....NJJJJJSSFFF","....NJJJSSNFFF.","....NJJJJJ.....","....NJJJJJ.....","...PPPPNNN.....","...ppPP........","..ppPP.........","..ppPP.........",".ppPP..........","kkKK...........","kkKK...........","YYYYY.........."],
 [7,18,"..............HHHH.",".............HHHHHH","............HHHHHFG","...PPPNNNNNNHhHHFFG","...PPPJJJJJJSSSFFFF","...PPPJJJJSS.......","...PPPJJJJJJ.......",".pppPP.............","kk.PP..............","kkPP...............","YKK................",".KK................",".YYY..............."],
 [7,23,"..............HH....",".............hhHH...","YkkpPPPNNNNNNhHHHH..","Y...PPPJJJJJJHHHHHFF","....PPPJJJJJJHFHHH..","YKKPPPPJJJJSSgFFHH..","Y............SSSFFFF"],
 [7,26,"..............HH....",".............hhHH...","YkkpPPPNNNNNNhHHHH..","Y...PPPJJJJJJHHHHHFF","....PPPJJJJJJHFHHH..","YKKPPPPJJJJSSgFFHH.."]
],
diveBall:[
 [10,14,"........HHHH..",".......HHHHHH.","......HHHHHFG.","......HhHHFFG.",".......hhHHgG.","....NJJJJJNFFF","....NJJSJJ....","....NJJSBBb...","....NJJSbBB...","...PPPPNNN....","...ppPP.......","..ppPP........","..ppPP........",".ppPP.........","kkKK..........","kkKK..........","YYYYY........."],
 [7,18,"..............HHHH.",".............HHHHHH","............HHHHHFG","...PPPNNNNNNHhHHFFG","...PPPJJJJJJ.hhHHgG","...PPPJJJJSJBBb....","...PPPJJJJJSbBB....",".pppPP......S......","kk.PP..............","kkPP...............","YKK................",".KK................",".YYY..............."],
 [7,23,"..............HH...",".............hhHHFF","YkkpPPPNNNNNNhHHHH.","Y...PPPJJJJJJHHHHH.","....PPPJJJJJJHFHHH.","YKKPPPPJJJJSJBBbHH.","Y...........SbBBH.."],
 [7,26,"..............HH...",".............hhHHFF","YkkpPPPNNNNNNhHHHH.","Y...PPPJJJJJJHHHHH.","....PPPJJJJJJHFHHH.","YKKPPPPJJJJSJBBbHH."]
],
tumble:[
 [10,14,"........HHHH.",".......HHHHHH","......HHHHHFG","......HhHHFFG",".......hhHHgG","....NJJJJJ...","....NJJSJJ...","....NJJSBBb..","....NJJSbBB..","...PPPPNNN...","...ppPP......","..pp..PP.....","..pp..PP.....",".pp....PP....","kk.....KK....","YYY....KK....",".......YYY..."],
 [7,18,"..............HHHH.",".............HHHHHH","............HHHHHFG","...PPPNNNNNNHhHHFFG","...PPPJJJJJJ.hhHHgG","...PPPJJJJSJBBb....","...PPPJJJJJSbBB....",".pppPP......S......","kk.PP..............","kkPP...............","YKK................",".KK................",".YYY..............."],
 [7,25,"..............HH...",".............hhHHFF","YkkpPPPNNNNNNhHHHH.","Y...PPPJJJJJJHHHHH.","....PPPJJJJJJHFHHH.","YKKPPPPJJJJSJBBbHH.","Y...........SbBBH.."],
 [7,26,"..............HH...",".............hhHHFF","YkkpPPPNNNNNNhHHHH.","Y...PPPJJJJJJHHHHH.","....PPPJJJJJJHFHHH.","YKKPPPPJJJJSJBBbHH."]
],
trip:[
 [10,13,"....HHHH.....","...HHHHHH....","..HHHHHFG....","..HhHHFFG....","FF.hhHHgGF...","..SSJJJJ.....","..NJSJJJ.....","..NJJJJJ.....","..NJJJJJ.....","..NNNNNN.....","...PPPP......","...ppPP......","...pp.PPP....","....pp..PP...","....pp...KKK.",".....kk...YYY",".....kk......",".....YYY....."],
 [8,15,"...F......F.....","...F......F.....","..HHFH...N......",".HHHSHH..N......","HHHHHSG.N.......","HhHHFFSJJJ......",".hhHHgGJJJ......",".....NJJJJ......",".....NNNPPP.....","........PPP.....",".........pPP....","..........pPP...","..........ppPP..","...........ppKK.","...........kkKK.","...........YYYYY"],
 [8,22,"........F..F........","........F..F........",".......S..N.........",".HGGG..S..N.........","HHFFg..S.N.......Ykk","HHHFHJJSJJJPPP.ppY..","HHHHHJJJJJJPPPpp....","HHHHhJJJJJJPPP......",".HHhhNNNNNNPPPPPPYKK","..HH.............Y.."],
 [8,23,"........F..F........","........F..F........",".......S..N.........",".HGGG..S..N.........","HHFFg..S.N.......Ykk","HHHFHJJSJJJPPP.ppY..","HHHHHJJJJJJPPPpp....","HHHHhJJJJJJPPP......",".HHhhNNNNNNPPPPPPYKK"]
],
down:[
 [7,26,"..............HH....",".............hhHH...","YkkpPPPNNNNNNhHHHH..","Y...PPPJJJJJJHHHHHFF","....PPPJJJJJJHFHHH..","YKKPPPPJJJJSSgFFHH.."]
],
onBack:[
 [8,23,"........F..F........","........F..F........",".......S..N.........",".HGGG..S..N.........","HHFFg..S.N.......Ykk","HHHFHJJSJJJPPP.ppY..","HHHHHJJJJJJPPPpp....","HHHHhJJJJJJPPP......",".HHhhNNNNNNPPPPPPYKK"]
],
throw:[
 [10,13,"BBb..HHHH..","bBB.HHHHHH.",".F.HHHHHFG.",".F.HhHHFFG.","..F.hhHHgG.","..SSJJJJ...","..NJSSJJ...","..NJJJJJNFF","..NJJJJJ...","..NNNNNN...","...PPPP....","...ppPP....","..pp..PP...","..pp...PP..",".pp.....PP.","kk......KK.","kk......KK.","YYY.....YYY"],
 [10,13,"......HHHH..",".....HHHHHH.","....HHHHHFGF","....HhHHFFF.",".....hhHHSG.","...NJJJSS...","...NJJSJJ...","...NJJJJJ...","...NJJJJJ...","..FNNNNNN...","..FPPPP.....","...ppPP.....","..pp..PP....","..pp...PP...",".pp.....PP..","kk......KK..","kk......KK..","YYY.....YYY."],
 [10,14,"........HHHH.",".......HHHHHH","......HHHHHFG","......HhHHFFG",".......hhHHgG","....NJJJJJ...","....NJJJSJ...","....NJJJJS...","....NJJJJJS..","...PPPPNNNF..","...FpPP...F..","..pp..PP..F..","..pp...PP....",".pp.....PP...","kk......KK...","kk......KK...","YYY.....YYY.."]
],
kneel:[
 [10,15,"......HHHH.",".....HHHHHH","....HHHHHFG","....HhHHFFG",".....hhHHgG","...NJJJJJ..","...NJJJSJ..","...NJJJSBBb","...NJJJSbBB","...NNNNNN..","...PPPP....","...ppPP....","..pp..PPP..","..pp...KK..","kkk....KK..","YYY....YYY."],
 [10,16,"......HHHH.",".....HHHHHH","....HHHHHFG","....HhHHFFG",".....hhHHgG","...NJJJJJ..","...NJJJSJ..","...NJJJSBBb","...NJJJSbBB","...NNNNNN..","...PPPP....","...ppPPPPP.","...pp...KK.","kkkkp...KK.","YYY.....YYY"]
],
slide:[
 [11,14,"..HHHH......",".HHHHHH.....","HHHHHFG.....","HhHHFFG.....",".hhHHgG.....","NJJJJJ......","NJJJSJ......","NJJJSBBb....","NJJJSbBB....","NNNNNN......","F.PPPP......","..ppPP......","...ppPPP....","...pp..PP...","....pp..KKK.",".....kkk.YYY","......YYY..."],
 [9,19,"..HHHH..........",".HHHHHH.........","HHHHHFG.........","HhHHFFG.........",".hhHHgG.........","..NJJSJBBb......","..NJJJSbBB......",".NNNNNSPPpp.....","F.....PPPPPpkYkk","F.........PPKYKK",".............Y.."],
 [9,18,".....BBb........",".....bBB........","..HHHF..........",".HHHHFH.........","HHHHSFG.........","HhHHSFG.........",".hhHSgG.........","..NJSJJ.........","..NJJJPPP.......",".NNNNNPPPpp.....","F.....PPPPPpkYkk","F.........PPKYKK",".............Y.."]
],
signal:[
 [12,13,"...HHHH.","..HHHHHH",".HHHHHFG",".HhHHFFG","..hhHHgG","NJJJJJ..","NJJJSJ..","NJJJJS..","NJJJJS..","NNNNNNF.",".PPPP...",".ppPP...",".ppPP...",".ppPP...",".ppPP...",".kkKK...",".kkKK...",".YYYYY.."],
 [12,13,"...HHHH....","..HHHHHH...",".HHHHHFG...",".HhHHFFG...","..hhHHgG...","NJJJJJ.....","NJJJSSSSFFF","NJJJJJ.....","NJJJJJ.....","NNNNNN.....",".PPPP......",".ppPP......",".ppPP......","pp..PP.....","pp..PP.....","kk..KK.....","kk..KK.....","YYY.YYY...."],
 [12,13,"...HHHH...","..HHHHHH..",".HHHHHFG.F",".HhHHFFGF.","..hhHHgS..","NJJJJSS...","NJJJSJ....","NJJJJJ....","NJJJJJ....","NNNNNN....",".PPPP.....",".ppPP.....",".ppPP.....","pp..PP....","pp..PP....","kk..KK....","kk..KK....","YYY.YYY..."]
],
getUp:[
 [8,21,".............HHHH.","............HHHHHH",".....NNNNNNHHHHHFG","..PPPJJJJJJHhHHFFG","..PPPJJJJJS.hhHHgG","..PPPJJJJJJS......","..ppPP....NS......","..ppPP....FF......","kkKKK.....FF......","YYYYY............."],
 [10,16,"......HHHH.",".....HHHHHH","....HHHHHFG","....HhHHFFG",".....hhHHgG","...NJJJJJ..","...NJJJSJ..","...NJJJJS..","...NJJJJS..","...NNNNNF..","...PPPP.F..","...ppPPPPP.","...pp...KK.","kkkkp...KK.","YYY.....YYY"],
 [12,14,"....HHHH.","...HHHHHH","..HHHHHFG","..HhHHFFG","...hhHHgG",".NJJJJJ..",".NJJJSJ..",".NJJJJS..",".NJJJJS..",".NNNNNF..",".PPPP.F..",".ppPP....","pp..PP...","pp...PP..","kk...KK..","kk...KK..","YYY..YYY."]
],
leap:[
 [12,15,"....HHHH.","...HHHFHH","..HHHHFFG","..HhHSFFG","...hhSHgG",".NJJSJJ..",".NJJJJJ..",".NJJJJJ..",".NJJJJJ..",".NNNNNN..",".PPPP....",".ppPP....","pp..PP...","pp...PP..","kk..KK...","YYY.YYY.."],
 [12,5,".....BBb","...HHbBB","..HHHHFH",".HHHHHFG",".HhHHSFG","..hhHSgG","NJJJSJ..","NJJJSJ..","NJJJJJ..","NJJJJJ..","NNNNNN..",".PPPP...",".ppPP...",".pp.PP..","pp...PP.","pp..KK..",".kkkKK..","..YYYYY."],
 [10,14,"......HHHH..",".....HHHHHH.","....HHHHHFG.","....HhHHFFG.",".....hhHHgG.","...NJJJJJ...","...NJJSJJ...","...NJJSBBb..","...NJJSbBB..","..FNNNNNN...","..FPPPP.....","...ppPP.....","..pp..PPP...",".pp.....PP..","kk.......KK.","kk.......KK.","YYY......YYY"]
],
engage:[
 [10,14,"........HHHH..",".......HHHHHH.","......HHHHHFG.","......HhHHFFG.",".......hhHHgG.","....NJJJJJ....","....NJJJSSSSFF","....NJJJJJN...","....NJJJJJ.FF.","...PPPPNNN....","...ppPP.......","..pp..PP......","..pp...PP.....",".pp.....PP....","kk......KK....","kk......KK....","YYY.....YYY..."],
 [9,14,"..........HHHH.",".........HHHHHH","........HHHHHFG","........HhHHFFG",".........hhHHgG",".....NJJJJJ....",".....NJJJSSNFFF",".....NJJJJJSSFF",".....NJJJJJ....","....PPPPNNN....","....ppPP.......","...pp..PP......","..pp...PP......",".pp.....PP.....","kk.......KK....","kk........KK...","YYY.......YYY.."]
],
};
// where the ball sits in frames that carry it ([x, y] in the cell, or null)
const HANDS={"qbSet":[[20,21]],"stiffArm":[[18,22]],"juke":[[17,22]],"spike":[[18,13],null],"carry":[[18,21],[18,22],[18,21],[18,21],[18,21],[18,22],[18,21],[18,21]],"diveBall":[[19,22],[20,24],[21,29],[21,32]],"tumble":[[19,22],[20,24],[21,31],[21,32]],"throw":[[11,14],null,null],"kneel":[[19,23],[19,24]],"slide":[[17,22],[17,25],[15,19]],"leap":[null,[18,6],[18,22]]};
const SKINS=['#f1c7a0','#d9a066','#a86b42','#6e432a'];
const FIXED={G:'#9e9e9e',g:'#808080',B:'#7a3b12',b:'#4a240b',W:'#ffffff',w:'#d8d8d8',a:'rgba(255,255,255,.52)',x:'rgba(38,38,38,.48)'};
const rgb=h=>{h=String(h||'#ffffff').replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));};
const shade=(h,f)=>'#'+rgb(h).map(v=>Math.round(v*f).toString(16).padStart(2,'0')).join('');
function palette(team,away,skin){
 const c1=team&&team.c1||'#2455cc',c2=team&&team.c2||'#ffffff';
 // Change kit colours here.
 const jersey=away?'#f4f4f4':c1, pants=away?'#d8d8d8':c2, helmet=away?c1:c2, sock=away?c1:c2, shoe='#222222';
 const face=typeof skin==='string'&&skin[0]==='#'?skin:SKINS[Number.isInteger(skin)?Math.abs(skin)%SKINS.length:1];
 return {...FIXED,J:jersey,S:shade(jersey,.76),N:shade(jersey,.5),F:face,H:helmet,h:shade(helmet,.55),
  P:pants,p:shade(pants,.66),o:shade(pants,.42),K:sock,k:shade(sock,.6),Y:shoe};
}
function draw(frame,pal){
 const cv=document.createElement('canvas');cv.width=SW;cv.height=SH;
 const c=cv.getContext('2d');if(!c)return null;const [x0,y0,...rows]=frame;
 rows.forEach((row,y)=>{for(let x=0;x<row.length;x++){const k=row[x];if(k==='.')continue;
  c.fillStyle=pal[k];c.fillRect((x0+x)*SCALE,(y0+y)*SCALE,SCALE,SCALE);}});
 return cv;
}
// pose names the game asks for -> animation in ART (numbered poses like run3 pick that frame)
const POSES={block:'engage',three:'lineStance',qbset:'qbSet',stiff:'stiffArm',celeb:'celebrate',back:'onBack',fall:'tumble',sack:'tumble',bdive:'diveBall'};
function resolve(pose){
 const m=/^([a-z]+?)(\d+)$/i.exec(pose||'stand');let name=m?m[1]:(pose||'stand'),n=m?+m[2]:0;
 name=ART[name]?name:POSES[name]||'stand';const list=ART[name];n=Math.min(n,list.length-1);
 return {name,n,data:list[n],hand:(HANDS[name]||[])[n]||null};
}
const cache=new Map();
// mir is ignored: the game flips the finished sprite itself
function get(team,away,skin,no,pose,mir){
 const f=resolve(pose),pal=palette(team,away,skin),key=[f.name,f.n,pal.J,pal.H,pal.P,pal.K,pal.F].join('|');
 if(!cache.has(key)){const c=draw(f.data,pal);cache.set(key,c?{c,ox:OX,oy:OY,hand:f.hand?[(f.hand[0]+.5)*SCALE-OX,(f.hand[1]+.5)*SCALE-OY]:null,ball:!!f.hand}:null);}
 return cache.get(key);
}
// football in flight: small ball at 16 angles
const balls=[];
function ball(a){const i=((Math.round((a||0)/(Math.PI/8))%16)+16)%16;if(balls[i]!==undefined)return balls[i];const cv=document.createElement('canvas');cv.width=11;cv.height=11;const c=cv.getContext('2d');
 if(!c||!c.getImageData){balls[i]=null;return null}c.translate(5.5,5.5);c.rotate(i*Math.PI/8);c.fillStyle='#7a3b12';c.beginPath();c.ellipse(0,0,3.4,2.1,0,0,Math.PI*2);c.fill();c.fillStyle='#fff';c.fillRect(-1,-.5,2,1);
 const im=c.getImageData(0,0,11,11);if(!im||!im.data){balls[i]=null;return null}const d=im.data;for(let j=3;j<d.length;j+=4)d[j]=d[j]<110?0:255;c.putImageData(im,0,0);balls[i]=cv;return cv}
function clash(a,b){const A=rgb(a&&a.c1||'#000'),B=rgb(b&&b.c1||'#fff');return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])<110;}
window.RGS={get,ball,clash,poses:ART,aliases:POSES,SW,SH};
})();
