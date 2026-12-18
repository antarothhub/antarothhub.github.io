// Gravuras originais de traço, reproduzidas localmente no Canvas.
const drawings = {
  coelho: 'M40 67Q24 58 33 46Q36 41 43 42Q29 12 39 11Q50 12 52 39Q58 13 65 16Q72 20 56 44Q70 53 58 65Q77 71 75 81H35Q31 73 40 67Z M53 52h1',
  garca: 'M26 76L56 62L52 43Q51 29 65 25L88 27L70 31Q63 34 66 43L74 57Q77 67 62 72L49 88 M58 70L69 87H81 M25 76L40 57L53 59 M62 29h1',
  raposa: 'M25 29L43 45Q50 41 57 45L75 29L71 62L50 78L29 62Z M33 55L45 60 M67 55L55 60 M46 70h8 M25 29L34 49 M75 29L66 49',
  'cabrito-preto': 'M38 41C21 41 15 22 29 16C22 25 34 30 42 31 M62 41C79 41 85 22 71 16C78 25 66 30 58 31 M34 44L25 46L33 54L37 52Q38 72 50 79Q62 72 63 52L67 54L75 46L66 44Q65 32 50 33Q35 32 34 44Z M42 53h3 M55 53h3 M47 68h6',
  gato: 'M29 43L27 22L43 35Q50 31 57 35L73 22L71 43Q80 57 67 70Q50 82 33 70Q20 57 29 43Z M34 52Q40 48 45 53 M55 53Q60 48 66 52 M47 61h6l-3 4Z M24 59L14 57 M24 64L14 66 M76 59L86 57 M76 64L86 66',
  cachorro: 'M34 35Q50 24 66 35L76 63Q80 71 71 68L63 54Q66 77 50 79Q34 77 37 54L29 68Q20 71 24 63Z M39 50h2 M59 50h2 M45 61Q50 57 55 61L50 67Z M50 67v5',
  'ovelha-branca': 'M34 49Q20 52 24 38Q21 26 34 27Q39 15 50 22Q61 15 66 27Q79 26 76 38Q80 52 66 49 M36 45L26 51L37 57Q37 73 50 77Q63 73 63 57L74 51L64 45Q50 53 36 45Z M43 57h1 M56 57h1 M47 68h6',
  genesis: 'M50 19C61 38 74 48 74 64A24 24 0 0 1 26 64C26 48 39 38 50 19Z M50 44v34 M50 65Q36 64 33 55Q46 52 50 65 M50 59Q63 58 66 49Q53 47 50 59',
  silencio: 'M20 51Q50 32 80 51Q50 76 20 51Z M20 51h60 M34 43Q49 23 50 21Q51 23 66 43 M50 76v8',
  passagem: 'M30 80V45A20 20 0 0 1 70 45V80 M40 80V46A10 10 0 0 1 60 46V80 M22 80h56 M24 61h6 M70 61h6',
  efemero: 'M33 23h34 M33 77h34 M37 24c0 14 4 17 13 26c-9 9-13 12-13 26 M63 24c0 14-4 17-13 26c9 9 13 12 13 26 M40 70l10-7l10 7 M43 35h14',
  obsessao: 'M50 21a29 29 0 1 0 0 58a29 29 0 1 0 0-58 M50 34a16 16 0 1 0 0 32a16 16 0 1 0 0-32 M50 14v16 M50 70v16 M14 50h16 M70 50h16 M50 46v8 M46 50h8',
  'dominio-34': 'M26 39h48v41H26Z M29 39V24h10v8h7v-8h8v8h7v-8h10v15 M42 80V61a8 8 0 0 1 16 0v19 M29 49h42',
  penitencia: 'M47 75h6V36l-3-14l-3 14Z M34 61h32 M50 76v8 M33 35q-15 17 0 22q15-5 0-22Z',
  dissolucao: 'M52 24Q23 55 23 66a14 14 0 0 0 28 0q0-8-14-26 M68 35Q55 51 55 58a10 10 0 0 0 20 0q0-7-7-23Z M57 75l20 0 M29 84h42',
  ancestral: 'M50 74V23 M50 55Q38 33 23 34q1 19 27 22 M50 48Q63 26 78 28q-3 19-28 21 M50 73q-9 0-16 10 M50 73q9 0 16 10 M50 73v12',
  viajante: 'M36 80L61 23 M60 22q11-7 15 4q2 10-8 11 M25 80h49 M26 52l22-11l18 12 M50 12v8 M46 16h8',
  arte: 'M21 63Q24 31 50 27q22-5 29 19q3 8-8 10q-17 2-14 11q3 13-15 12q-17 0-21-16Z M34 50h1 M45 40h1 M61 41h1 M32 62h1',
  ilusao: 'M16 53Q36 30 50 31Q64 30 84 53Q64 76 50 75Q36 76 16 53Z M50 39a14 14 0 1 0 0 28a14 14 0 1 0 0-28 M50 18v8 M28 24l5 7 M72 24l-5 7',
  equilibrio: 'M50 22v54 M36 77h28 M22 37h56 M27 38l-9 18h18Z M73 38l-9 18h18Z M18 56q9 14 18 0 M64 56q9 14 18 0'
};

export function drawZaynEmblem(canvas) {
  const c = canvas.getContext('2d');
  c.translate(260,130);
  c.scale(2,2);
  c.strokeStyle = '#D4AD64';
  c.lineWidth = .55;
  for (const r of [30,39,53]) {
    c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.stroke();
  }
  for (let i=0;i<32;i++) {
    c.save(); c.rotate(i*Math.PI/16);
    c.beginPath(); c.moveTo(0,-51); c.lineTo(0,i%4===0?-59:-55); c.stroke();
    c.restore();
  }
  c.stroke(new Path2D('M0-36Q7-9 29 0Q7 9 0 36Q-7 9-29 0Q-7-9 0-36Z M0-13L7 0L0 13L-7 0Z'));
  for (const side of [-1,1]) {
    c.save(); c.scale(side,1);
    c.lineWidth=.9;
    c.stroke(new Path2D('M44 34C70 42 95 36 96 21C97 10 87 5 77 7C61 10 59 23 68 26C75 28 80 22 78 17C103 18 112 4 110-6C108-16 97-17 90-11C84-6 81-1 74-3Q64-5 64-18Q64-29 72-31Q85-31 85-19Q85-11 76-10 M67-26Q78-23 79-13 M44-34Q53-38 60-38 M99-21l5-7l5 7l-5 7Z M111 17q9-2 14-10q1 12-10 17'));
    c.restore();
  }
}

export function drawEngraving(canvas, id) {
  const c = canvas.getContext('2d');
  c.scale(canvas.width / 120, canvas.height / 160);
  c.fillStyle = '#eadbc3';
  c.fillRect(0, 0, 120, 160);
  c.strokeStyle = '#927040';
  c.lineWidth = .65;
  c.strokeRect(4, 4, 112, 152);
  c.strokeRect(8, 8, 104, 144);
  c.save();
  c.beginPath();
  c.ellipse(60, 80, 43, 53, 0, 0, Math.PI * 2);
  c.clip();
  c.strokeStyle = '#cbb38b';
  for (let offset = -130; offset < 140; offset += 4) {
    c.beginPath();
    c.moveTo(offset, 145);
    c.lineTo(offset + 130, 15);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(60, 80, 37, 45, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.strokeStyle = '#927040';
  for (const [x, y] of [[60, 18], [60, 142], [16, 16], [104, 16], [16, 144], [104, 144]]) {
    c.beginPath();
    c.moveTo(x, y - 4); c.lineTo(x + 3, y); c.lineTo(x, y + 4); c.lineTo(x - 3, y);
    c.closePath();
    c.stroke();
  }
  c.translate(10, 30);
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const glyph = new Path2D(drawings[id]);
  c.strokeStyle = '#b58e54';
  c.translate(1.7, 1.7);
  c.stroke(glyph);
  c.translate(-1.7, -1.7);
  c.strokeStyle = '#512179';
  c.stroke(glyph);
}
