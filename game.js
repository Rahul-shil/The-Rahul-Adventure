(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  const overlay = $('overlay'), gameOver = $('gameOver'), pauseBtn = $('pauseBtn');
  const W = 960, H = 540, groundY = 430;
  let state = 'menu', last = 0, elapsed = 0, score = 0, coins = 0, speed = 330;
  let obstacles = [], pickups = [], clouds = [], particles = [];
  let audioCtx = null, soundOn = true, musicTimer = null, musicStep = 0;
  const heroImage = new Image();
  heroImage.src = 'assets/rahul-hero.png';
  // Four hand-drawn poses create a looping run cycle for Rahul.
  const runFrames = Array.from({length:4}, (_,i) => {
    const image = new Image();
    image.src = `assets/rahul-run-${i+1}.png`;
    return image;
  });
  const player = {x:145,y:groundY-100,w:78,h:100,vy:0,onGround:true,run:0};
  let bestScore = 0;
  try { bestScore = Number(localStorage.getItem('rahulAdventureBest') || 0); } catch(e) {}
  $('best').textContent = String(bestScore).padStart(5,'0');

  for(let i=0;i<7;i++) clouds.push({x:i*180+30,y:55+(i%3)*48,s:0.7+(i%3)*0.18});
  function resizeCanvas(){ /* Canvas scales responsively through CSS; game coordinates remain stable. */ }
  function roundedRect(x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function initAudio(){
    if(!soundOn) return;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(AC&&!audioCtx){audioCtx=new AC();}
    if(audioCtx?.state==='suspended') audioCtx.resume();
  }
  function beep(freq=440,duration=.08,type='sine',volume=.035){
    if(!soundOn)return; initAudio(); if(!audioCtx)return;
    const o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(volume,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
    o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);
  }
  function startMusic(){
    stopMusic(); if(!soundOn)return;
    const notes=[392,494,587,494,440,523,659,523];
    musicTimer=setInterval(()=>{if(state==='playing'){beep(notes[musicStep++%notes.length],.16,'triangle',.012)}},260);
  }
  function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}}
  function reset(){
    score=0;coins=0;elapsed=0;speed=330;obstacles=[];pickups=[];particles=[];
    player.y=groundY-player.h;player.vy=0;player.onGround=true;player.run=0;
    $('score').textContent='00000';$('coins').textContent='0';$('level').textContent='1';
  }
  function startGame(){
    initAudio();reset();state='playing';overlay.classList.add('hidden');gameOver.classList.add('hidden');pauseBtn.classList.remove('hidden');startMusic();last=performance.now();requestAnimationFrame(loop);
  }
  function jump(){
    if(state!=='playing')return;
    if(player.onGround){player.vy=-760;player.onGround=false;beep(560,.11,'square',.025)}
  }
  function endGame(){
    state='over';stopMusic();pauseBtn.classList.add('hidden');
    $('finalScore').textContent=Math.floor(score);
    $('finalCoins').textContent=coins;
    if(Math.floor(score)>bestScore){
      bestScore=Math.floor(score);
      try { localStorage.setItem('rahulAdventureBest', String(bestScore)); } catch(e) {}
      $('best').textContent=String(bestScore).padStart(5,'0');
    }
    gameOver.classList.remove('hidden');beep(170,.28,'sawtooth',.035);
  }
  function togglePause(){
    if(state==='playing'){state='paused';stopMusic();pauseBtn.textContent='▶';}
    else if(state==='paused'){state='playing';pauseBtn.textContent='Ⅱ';last=performance.now();startMusic();requestAnimationFrame(loop);}
  }
  function spawnObstacle(){
    const type=Math.random()<.55?'bush':'crate';
    obstacles.push({x:W+30,w:type==='bush'?48:48,h:type==='bush'?42:52,type});
    if(Math.random()<.75){const y=groundY-125-Math.random()*45;pickups.push({x:W+115,y,r:13,taken:false})}
  }
  function update(dt){
    elapsed+=dt;speed=330+Math.min(250,elapsed*5.3);
    score+=dt*10;
    $('score').textContent=String(Math.floor(score)).padStart(5,'0');
    $('level').textContent=String(1+Math.floor(elapsed/25));
    player.run+=dt*13;
    player.vy+=1900*dt;player.y+=player.vy*dt;
    if(player.y>=groundY-player.h){player.y=groundY-player.h;player.vy=0;player.onGround=true}
    for(const c of clouds){c.x-=speed*.07*dt;if(c.x<-100)c.x=W+100}
    if(!obstacles.length||obstacles[obstacles.length-1].x<W-300-Math.random()*140)spawnObstacle();
    obstacles.forEach(o=>o.x-=speed*dt);
    pickups.forEach(p=>{p.x-=speed*dt;if(!p.taken&&circleRect(p.x,p.y,p.r,player.x+7,player.y+5,player.w-14,player.h-8)){p.taken=true;coins++;$('coins').textContent=coins;beep(850,.1,'sine',.035);for(let i=0;i<7;i++)particles.push({x:p.x,y:p.y,vx:(Math.random()-.5)*180,vy:-Math.random()*180,life:.5})}});
    obstacles=obstacles.filter(o=>o.x>-100);pickups=pickups.filter(p=>p.x>-50&&!p.taken);
    for(const o of obstacles){const oh=o.type==='bush'?o.h:o.h;if(rectHit(player.x+9,player.y+8,player.w-18,player.h-12,o.x+5,groundY-oh+8,o.w-10,oh-8)){endGame();break}}
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=450*dt;p.life-=dt});particles=particles.filter(p=>p.life>0);
  }
  function circleRect(cx,cy,r,x,y,w,h){const nx=Math.max(x,Math.min(cx,x+w)),ny=Math.max(y,Math.min(cy,y+h));return (cx-nx)**2+(cy-ny)**2<r*r}
  function rectHit(ax,ay,aw,ah,bx,by,bw,bh){return ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by}
  function drawBackground(){
    const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#75d4ed');g.addColorStop(.68,'#d7f2d5');g.addColorStop(1,'#a6d987');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // sun
    ctx.fillStyle='#ffe58b';ctx.beginPath();ctx.arc(790,100,48,0,Math.PI*2);ctx.fill();
    // distant hills
    ctx.fillStyle='#9bd6a0';ctx.beginPath();ctx.moveTo(0,340);for(let x=0;x<=W;x+=80)ctx.quadraticCurveTo(x+40,250+(x%160),x+80,340);ctx.lineTo(W,450);ctx.lineTo(0,450);ctx.fill();
    ctx.fillStyle='#67bd83';ctx.beginPath();ctx.moveTo(0,390);for(let x=0;x<=W;x+=100)ctx.quadraticCurveTo(x+50,310+(x%200),x+100,390);ctx.lineTo(W,455);ctx.lineTo(0,455);ctx.fill();
    clouds.forEach(c=>{ctx.fillStyle='#ffffffc9';ctx.beginPath();ctx.arc(c.x,c.y,23*c.s,0,Math.PI*2);ctx.arc(c.x+24*c.s,c.y-9*c.s,29*c.s,0,Math.PI*2);ctx.arc(c.x+50*c.s,c.y,21*c.s,0,Math.PI*2);ctx.fill()});
    // ground
    ctx.fillStyle='#7bc65e';ctx.fillRect(0,groundY,W,H-groundY);
    ctx.fillStyle='#4d9d50';ctx.fillRect(0,groundY,W,12);
    ctx.fillStyle='#d8b16b';ctx.fillRect(0,groundY+12,W,H-groundY-12);
    ctx.fillStyle='#c59450';for(let i=0;i<20;i++){const x=((i*73-(elapsed*speed*.45))%(W+60)+W+60)%(W+60);roundedRect(x,groundY+48,23,5,3,'#c59450')}
    // tiny flowers
    for(let i=0;i<15;i++){let x=((i*91-(elapsed*speed*.28))%(W+30)+W+30)%(W+30);ctx.fillStyle=i%2?'#fff0a8':'#fff';ctx.beginPath();ctx.arc(x,groundY+25,3,0,Math.PI*2);ctx.fill()}
  }
  function drawPlayer(){
    const bob=player.onGround?Math.sin(player.run)*2.5:0;
    const drawX=player.x-14, drawY=player.y-8+bob;
    // Rahul's custom cartoon artwork is used as the playable hero.
    ctx.fillStyle='#315c4b55';
    ctx.beginPath();
    ctx.ellipse(player.x+38,groundY+4,36,7,0,0,Math.PI*2);
    ctx.fill();
    const frameIndex = player.onGround ? Math.floor(player.run * 0.5) % runFrames.length : 1;
    const activeFrame = runFrames[frameIndex];
    if(activeFrame && activeFrame.complete && activeFrame.naturalWidth>0){
      // The frame changes several times per second, making Rahul's legs and arms run.
      const airTilt = player.onGround ? 0 : -3;
      ctx.save();
      ctx.translate(player.x + player.w/2, player.y + player.h/2 + bob);
      ctx.rotate(airTilt * Math.PI / 180);
      ctx.drawImage(activeFrame, -52, -62, 104, 124);
      ctx.restore();
    } else if(heroImage.complete && heroImage.naturalWidth>0){
      // Keep the original portrait visible while the animation frames load.
      ctx.drawImage(heroImage,drawX,drawY,106,110);
    } else {
      roundedRect(player.x+8,player.y+24,60,60,12,'#214b83');
      ctx.fillStyle='#bd784e';
      ctx.beginPath();ctx.arc(player.x+40,player.y+17,19,0,Math.PI*2);ctx.fill();
    }
  }
  function drawObstacle(o){
    if(o.type==='bush'){
      ctx.fillStyle='#347e4b';ctx.beginPath();ctx.arc(o.x+14,groundY-17,19,0,Math.PI*2);ctx.arc(o.x+32,groundY-25,22,0,Math.PI*2);ctx.arc(o.x+47,groundY-15,17,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#63b85d';ctx.beginPath();ctx.arc(o.x+25,groundY-30,8,0,Math.PI*2);ctx.fill();
    }else{
      roundedRect(o.x,groundY-o.h,o.w,o.h,7,'#b97842');roundedRect(o.x+5,groundY-o.h+7,o.w-10,8,3,'#e8b16c');
      ctx.strokeStyle='#87502f';ctx.lineWidth=4;ctx.strokeRect(o.x+5,groundY-o.h+17,o.w-10,o.h-22);
    }
  }
  function draw(){
    drawBackground();
    pickups.forEach(p=>{ctx.fillStyle='#ffcf43';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e89b25';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#fff1a8';ctx.fillRect(p.x-2,p.y-7,4,14)});
    obstacles.forEach(drawObstacle);drawPlayer();
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life*2);ctx.fillStyle='#ffd24c';ctx.fillRect(p.x,p.y,5,5);ctx.globalAlpha=1});
    if(state==='paused'){ctx.fillStyle='#17334c88';ctx.fillRect(0,0,W,H);ctx.fillStyle='white';ctx.font='900 44px Nunito';ctx.textAlign='center';ctx.fillText('PAUSED',W/2,H/2)}
  }
  function loop(now){
    if(state!=='playing')return;
    const dt=Math.min((now-last)/1000,.033);last=now;
    update(dt);draw();
    if(state==='playing')requestAnimationFrame(loop);
  }
  function renderMenu(){reset();draw();overlay.classList.remove('hidden');gameOver.classList.add('hidden');pauseBtn.classList.add('hidden')}
  $('startBtn').addEventListener('click',startGame);
  $('restartBtn').addEventListener('click',startGame);
  $('homeBtn').addEventListener('click',()=>{state='menu';stopMusic();renderMenu()});
  pauseBtn.addEventListener('click',togglePause);
  $('jumpBtn').addEventListener('pointerdown',e=>{e.preventDefault();jump()});
  canvas.addEventListener('pointerdown',e=>{if(state==='playing')jump()});
  window.addEventListener('keydown',e=>{if(['Space','ArrowUp','KeyW'].includes(e.code)){e.preventDefault();jump()}if(e.code==='Escape')togglePause()});
  $('soundBtn').addEventListener('click',()=>{soundOn=!soundOn;$('soundBtn').innerHTML=soundOn?'♫ <span>ON</span>':'♫ <span>OFF</span>';if(soundOn){initAudio();startMusic()}else stopMusic()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')togglePause()});
  renderMenu();
})();