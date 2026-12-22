// Local game. Only the host can award a daily bonus.
(() => {
  'use strict';
  const size = 6, count = size * size, goal = 30;
  const names = ['Яблоко', 'Лимон', 'Груша', 'Слива', 'Клубника', 'Апельсин'];
  const row = i => Math.floor(i / size), col = i => i % size;
  const adjacent = (a,b) => a >= 0 && b >= 0 && a < count && b < count &&
    Math.abs(row(a) - row(b)) + Math.abs(col(a) - col(b)) === 1;
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const swap = (board,a,b) => { [board[a],board[b]] = [board[b],board[a]]; };

  // Intersecting runs and runs longer than three count each piece just once.
  function matches(board) {
    const found = new Set();
    function line(i,d) {
      if (board[i] === board[i-d] && board[i] === board[i-2*d])
        found.add(i).add(i-d).add(i-2*d);
    }
    for (let i=0; i<count; i++) {
      if (col(i)>=2) line(i,1);
      if (row(i)>=2) line(i,size);
    }
    return found;
  }

  function hint(board) {
    for (let i=0; i<count; i++) {
      for (const j of [i+1,i+size]) {
        if (!adjacent(i,j) || board[i]===board[j]) continue;
        swap(board,i,j);
        const possible = matches(board).size > 0;
        swap(board,i,j);
        if (possible) return [i,j];
      }
    }
    return null;
  }

  function deal(fruits) {
    // At most eight random deals. The final opening always permits moving
    // the middle of the second row up, even with a constant random source.
    const [a,b]=fruits;
    for (let n=0; n<=8; n++) {
      const board = n===8 ? [a,b,a,b,a,b,b,a] : [];
      for (let i=board.length; i<count; i++) {
        board.push(pick(fruits.filter(x=>
          !(col(i)>=2 && board[i-1]===x && board[i-2]===x) &&
          !(row(i)>=2 && board[i-size]===x && board[i-2*size]===x))));
      }
      if (hint(board)) return board;
    }
  }

  function refill(board,removed,fruits) {
    const fall = Array(count).fill(0);
    for(let x=0; x<size; x++) {
      let spaces=0;
      for(let i=count-size+x; i>=0; i-=size) {
        if (removed.has(i)) spaces++;
        else if (spaces) {
          const next=i+size*spaces;
          board[next]=board[i];
          fall[next]=spaces;
        }
      }
      for(let y=0; y<spaces; y++) {
        board[y*size+x]=pick(fruits);
        fall[y*size+x]=spaces;
      }
    }
    return fall;
  }

  window.makeMatch = function(root, {win, day=0}) {
    // Rotate one fruit out of the basket each day.
    const fruits=names.map((_,i)=>i).filter(i=>i!==((day%6)+6)%6);
    let board=deal(fruits), score=0, selected=-1, drag=null, ignoreClick=false;
    let done=false, disposed=false, busy=false;
    const controller = new AbortController();
    const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:controller.signal});
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const animations = new Set();
    const instructions='Собери по три одинаковых фрукта в ряд или столбик. Меняй соседей местами касанием или смахиванием.';
    const view=document.createElement('section');
    view.className='tb-match';
    view.innerHTML =
      '<div class="mt-head"><div class="mt-goal"><div><span>В корзине</span><strong data-m-score></strong></div>'+
      '<div class="mt-track" role="progressbar" aria-label="Собрано фруктов" aria-valuemin="0" aria-valuemax="'+goal+'"><i></i></div></div>'+
      '<button type="button" data-m-hint><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17c0-3.3-4-4.1-4-8a7 7 0 0 1 14 0c0 3.9-4 4.7-4 8ZM10 21h4M10 10l2 2 2-2m-2 2v5"/></svg>Подсказка</button></div>'+
      '<div class="mt-board" aria-busy="false" role="group" aria-label="Фрукты, 6 на 6. Стрелки перемещают фокус, пробел выбирает фрукт.">'+
      Array.from({length:count},(_,i)=>'<button type="button" data-m-cell="'+i+'" aria-pressed="false" tabindex="'+(i?-1:0)+'"><span aria-hidden="true"></span></button>').join('')+
      '</div><p class="mt-note" role="status" aria-live="polite"></p>';
    root.replaceChildren(view);
    const grid=view.querySelector('.mt-board'), cells=[...grid.children];
    const note=view.querySelector('.mt-note'), help=view.querySelector('[data-m-hint]');
    const meter=view.querySelector('.mt-track'), progress=view.querySelector('[data-m-score]');
    function render() {
      cells.forEach((cell,i)=>{
        const id=board[i];
        if(cell.dataset.fruit===String(id)) return;
        cell.dataset.fruit=id;
        cell.setAttribute('aria-label',names[id]+', ряд '+(row(i)+1)+', столбец '+(col(i)+1));
        cell.firstChild.style.backgroundPosition=(id%2*100)+'% '+(Math.floor(id/2)*50)+'%';
      });
      progress.textContent=score+' / '+goal;
      meter.setAttribute('aria-valuenow',String(score));
      meter.firstChild.style.transform='scaleX('+score/goal+')';
    }
    function select(i) {
      if(selected>=0)cells[selected].setAttribute('aria-pressed','false');
      selected=i;
      if(i>=0)cells[i].setAttribute('aria-pressed','true');
    }
    function clearHint(){
      for(const cell of cells)cell.classList.remove('mt-guide');
    }
    function focus(i) {
      cells.forEach((cell,k)=>{cell.tabIndex=k===i?0:-1});
    }
    function lock(flag) {
      busy=flag;
      grid.setAttribute('aria-busy',String(flag));
      help.disabled=flag;
    }
    function animate(i,frames,duration) {
      const el=cells[i].firstChild;
      if(disposed||motion.matches||!el.animate)return;
      const anim=el.animate(frames,{duration,easing:'ease-in-out'});
      animations.add(anim);
      return anim.finished.catch(()=>{}).finally(()=>animations.delete(anim));
    }

    async function move(a,b) {
      if(disposed||done||busy||!adjacent(a,b))return;
      lock(true);
      drag=null;
      select(-1);
      clearHint();
      swap(board,a,b);
      let found=matches(board);
      const valid=found.size>0;
      if(!valid)swap(board,a,b);
      await Promise.all([a,b].map((i,n)=>{
        const j=n?a:b;
        const path=['none','translate('+(cells[j].offsetLeft-cells[i].offsetLeft)+'px,'+
          (cells[j].offsetTop-cells[i].offsetTop)+'px)'];
        if(!valid)path.push('none');
        return animate(i,{transform:path},valid?125:230);
      }));
      if(disposed)return;
      if(!valid){
        note.textContent='Так ряд не получается. Попробуй другую пару.';
        lock(false);
        return;
      }
      render();
      const before=score;
      const step=cells[size].offsetTop-cells[0].offsetTop;
      while(found.size){
        await Promise.all([...found].map(i=>animate(i,{transform:['scale(1)','scale(1.13)','scale(0.1)'],opacity:[1,1,0]},155)));
        if(disposed)return;
        score=Math.min(goal,score+found.size);
        const fall=refill(board,found,fruits);
        render();
        await Promise.all(fall.map((steps,i)=>steps&&animate(i,{transform:['translateY(-'+(steps*step)+'px)','none']},185)));
        if(disposed)return;
        if(score===goal) {
          done=true;
          note.textContent='Корзина полна!';
          grid.setAttribute('aria-busy','false');
          win();
          return;
        }
        found=matches(board);
      }
      if(!hint(board)){
        board=deal(fruits);
        render();
        note.textContent='Ходов не осталось, фрукты перемешаны. Урожай сохранён.';
      }else note.textContent='В корзину добавлено '+(score-before)+'. Собрано '+score+' из '+goal+'.';
      lock(false);
    }

    listen(help,'click',()=>{
      if(busy||done)return;
      select(-1);
      clearHint();
      const [a,b]=hint(board);
      cells[a].classList.add('mt-guide');
      cells[b].classList.add('mt-guide');
      focus(a);
      const pos=i=>(row(i)+1)+' ряд, '+(col(i)+1)+' столбец';
      note.textContent='Поменяй выделенную пару. '+names[board[a]]+' ('+pos(a)+') и '+names[board[b]].toLowerCase()+' ('+pos(b)+').';
    });
    function index(e){return Number(e.target.closest('[data-m-cell]')?.dataset.mCell);}
    listen(grid,'keydown',e=>{
      const i=index(e);
      if(!Number.isInteger(i))return;
      if(e.key==='Escape'&&selected!==-1){
        e.stopPropagation();
        e.preventDefault();
        select(-1);
        note.textContent=instructions;
      }
      const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-size,ArrowDown:size}[e.key];
      if(!d)return;
      e.preventDefault();
      if(adjacent(i,i+d)) {
        focus(i+d);
        cells[i+d].focus();
      }
    });
    listen(grid,'click',e=>{
      const i=index(e);
      if(!Number.isInteger(i)||busy||done||(ignoreClick&&e.detail>0))return;
      focus(i);
      if(adjacent(selected,i))return move(selected,i);
      if(!cells[i].classList.contains('mt-guide'))clearHint();
      select(selected===i?-1:i);
      note.textContent=selected<0?instructions:'Теперь выбери соседа сверху, снизу, слева или справа.';
    });
    listen(grid,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      ignoreClick=false;
      const i=index(e);
      if(!Number.isInteger(i)||done||busy)return;
      drag={i,pointer:e.pointerId,x:e.clientX,y:e.clientY};
      cells[i].setPointerCapture(e.pointerId);
    });
    listen(grid,'pointercancel',e=>{if(drag?.pointer===e.pointerId)drag=null;});
    listen(grid,'pointerup',e=>{
      if(drag?.pointer!==e.pointerId)return;
      const {x,y,i}=drag;
      drag=null;
      const dx=e.clientX-x,dy=e.clientY-y;
      if(Math.max(Math.abs(dx),Math.abs(dy))<cells[i].clientWidth*.28)return;
      ignoreClick=true;
      const j=i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):size*Math.sign(dy));
      if(adjacent(i,j))move(i,j);
    });
    note.textContent=instructions;
    render();

    return ()=>{
      disposed=true;
      controller.abort();
      for(const animation of animations)animation.cancel();
      animations.clear();
      if(drag&&cells[drag.i].hasPointerCapture(drag.pointer))cells[drag.i].releasePointerCapture(drag.pointer);
      drag=null;
    };
  };
})();
