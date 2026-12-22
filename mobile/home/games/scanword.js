// A 6x6 culinary scanword. The first pair gives the row and column offsets
// within the 5x5 answer area. Six answers intersect in exactly nine squares.
(() => {
  'use strict';
  const puzzles = [
    ['024','024','КАКАО КОРКА СЛИВА КОКОС КОРЖИ ОПАРА'],
    ['024','014','СОЛОД РЕДИС ПИЦЦА СИРОП ОРЕХИ ДОСКА'],
    ['024','024','МАСЛО СМУЗИ АЛЫЧА МИСКА СОУСЫ ОЛИВА'],
    ['124','034','ПАСТА РАМЕН ТЕРКА ШПРОТ СТЕЙК МАНКА'],
    ['024','014','КОРКА ЗЕФИР ЛИМОН КИЗИЛ ОРЕХИ АЙРАН'],
    ['024','024','ЛАПША БЛИНЫ ОПАРА ЛОБИО ПЛИТА АЛЫЧА'],
    ['124','014','КЕФИР СДОБА СОУСЫ УКСУС БЕДРО ЗРАЗЫ']
  ];
  const clues = {
    КАКАО:['Бобы','Шоколадный напиток из тёртых бобов'],
    КОРКА:['Хруст','Хрустящая оболочка буханки хлеба'],
    СЛИВА:['Фрукт','Из этого фрукта делают чернослив'],
    КОКОС:['Пальма','Плод пальмы с белой мякотью'],
    КОРЖИ:['Слои','Выпеченные слои торта до сборки'],
    ОПАРА:['Тесто','Жидкая основа дрожжевого теста'],
    СОЛОД:['Злаки','Пророщенные зёрна для кваса'],
    РЕДИС:['Овощ','Розовый хрустящий овощ для окрошки'],
    ПИЦЦА:['Италия','Открытая лепёшка с начинкой из Неаполя'],
    СИРОП:['Сахар','Густая сладкая добавка к кофе'],
    ОРЕХИ:['Ядра','Фундук и кешью одним словом'],
    ДОСКА:['Нож','На ней нарезают овощи ножом'],
    МАСЛО:['Сливки','Из сливок его взбивают и мажут на хлеб'],
    СМУЗИ:['Фрукты','Густой напиток из фруктов в блендере'],
    АЛЫЧА:['Слива','Кислая слива для соуса ткемали'],
    МИСКА:['Посуда','Глубокая посуда для смешивания салата'],
    СОУСЫ:['К блюду','Песто и бешамель одним словом'],
    ОЛИВА:['Дерево','Дерево, на котором растут маслины'],
    ПАСТА:['Италия','Общее название спагетти и пенне'],
    РАМЕН:['Суп','Японский суп с пшеничной лапшой'],
    ТЕРКА:['Стружка','На ней измельчают сыр в стружку'],
    ШПРОТ:['Рыба','Балтийская килька, из которой делают консервы'],
    СТЕЙК:['Гриль','Толстый кусок мяса, например рибай'],
    МАНКА:['Каша','Пшеничная крупа для молочной каши'],
    ЗЕФИР:['Десерт','Воздушная сладость из фруктового пюре и белка'],
    ЛИМОН:['Цитрус','Жёлтый кислый цитрус к чаю'],
    КИЗИЛ:['Ягода','Терпкая красная ягода с продолговатой косточкой'],
    АЙРАН:['Питьё','Солоноватый кисломолочный напиток с водой'],
    ЛАПША:['Тесто','Тонкие полоски теста для куриного супа'],
    БЛИНЫ:['Праздник','Что пекут на Масленицу?'],
    ЛОБИО:['Грузия','Грузинское блюдо из фасоли с зеленью'],
    ПЛИТА:['Кухня','На ней есть конфорки для готовки'],
    КЕФИР:['Молоко','Кисломолочный напиток на грибках'],
    СДОБА:['Булки','Сладкая выпечка с маслом и яйцами'],
    УКСУС:['Кислота','Кислая приправа для маринада, бывает яблочной'],
    БЕДРО:['Курица','Часть куриной ножки над голенью'],
    ЗРАЗЫ:['Начинка','Котлеты с начинкой, например с грибами']
  };
  window.makeScanword = function(root, {win,day}) {
    const pick = Number.isSafeInteger(day) ? day : 0;
    const [rows,cols,list] = puzzles[(pick%puzzles.length+puzzles.length)%puzzles.length];
    const cells = Array.from({length:36},()=>({owners:[],value:''}));
    const words = list.split(' ').map((word,i)=>{
      const vertical=i>=3;
      const start=(Number((vertical ? cols : rows)[i%3])+1)*(vertical?1:6);
      cells[start].clue=i;
      const ids=[...word].map((letter,k)=>{
        const id=start+(k+1)*(vertical?6:1);
        cells[id].owners.push(i);
        cells[id].answer=letter;
        return id;
      });
      return {word,ids,arrow:vertical?'↓':'→',short:clues[word][0],full:clues[word][1]};
    });
    let focus=0, cursor=words[0].ids[0], hints=3, finished=false;
    const button=(attr,label)=>'<button type="button" '+attr+'>'+label+'</button>';
    const alphabet=[...new Set(list.replaceAll(' ',''))].sort();
    const card=document.createElement('section');
    card.className='tb-cross';
    card.setAttribute('aria-label','Кулинарный сканворд');
    card.innerHTML='<div class="cw-caption" aria-live="polite"><b></b><span></span></div>'+
      '<div class="cw-grid" role="group" aria-label="Поле">'+cells.map((c,id)=>{
        if(c.answer)return button('data-cw-cell="'+id+'"','');
        if(c.clue!=null){
          const w=words[c.clue];
          return button('data-cw-clue="'+c.clue+'" aria-label="'+w.full+' '+w.arrow+'"',
            '<span>'+w.short+'</span><b>'+w.arrow+'</b>');
        }
        return '<span class="cw-blank" aria-hidden="true">'+(!id?'✧':'')+'</span>';
      }).join('')+'</div>'+
      '<div class="cw-line"><span role="status">Выбери вопрос и впиши ответ</span><b></b></div>'+
      '<div class="cw-keys" style="--cw-cols:'+Math.ceil((alphabet.length+1)/2)+'">'+
      alphabet.map(c=>button('data-cw-key="'+c+'"',c)).join('')+
      button('data-cw-erase aria-label="Стереть букву"','⌫')+'</div>'+
      '<div class="cw-controls">'+button('data-cw-help','')+button('data-cw-check','Проверить')+'</div>';
    root.replaceChildren(card);
    const get=selector=>card.querySelector(selector);
    const caption=get('.cw-caption span'), arrow=get('.cw-caption b'), line=get('[role=status]'), count=get('.cw-line b');
    const help=get('[data-cw-help]');
    const solved=i=>words[i].ids.every(id=>cells[id].value===cells[id].answer);
    const wrong=c=>c.value && c.answer!==c.value;
    const first=i=>words[i].ids.find(id=>!cells[id].value)??words[i].ids.find(id=>wrong(cells[id]))??words[i].ids[0];
    const setWord=(i,id=first(i))=>{focus=i;cursor=id;};
    function paint(message) {
      const current=words[focus];
      const done=words.filter((_,i)=>solved(i)).length;
      arrow.textContent=current.arrow;
      caption.textContent=current.full;
      count.textContent=done+' / '+words.length;
      if(message!==undefined)line.textContent=message;
      help.textContent='Подсказка · '+hints;
      help.disabled=!hints||solved(focus);
      cells.forEach((c,id)=>{
        if(c.answer){
          const b=get('[data-cw-cell="'+id+'"]');
          b.textContent=c.value;
          b.classList.toggle('cw-word',c.owners.includes(focus));
          b.classList.toggle('cw-focus',id===cursor);
          b.classList.toggle('cw-wrong',!!c.error);
          b.setAttribute('aria-pressed',String(id===cursor));
          b.setAttribute('aria-label','Строка '+Math.floor(id/6)+', клетка '+(id%6)+', '+(c.value||'пусто')+(c.error?', ошибка':''));
        }else if(c.clue!=null){
          const b=get('[data-cw-clue="'+c.clue+'"]');
          b.setAttribute('aria-pressed',String(c.clue===focus));
          b.classList.toggle('cw-solved',solved(c.clue));
        }
      });
      if(done===words.length && !finished){
        finished=true;
        line.textContent='Всё верно!';
        win();
      }
    }
    function write(letter,hint=false) {
      const current=words[focus];
      cells[cursor].value=letter;
      cells[cursor].error=false;
      const index=current.ids.indexOf(cursor);
      const next=current.ids.slice(index+1).find(id=>!cells[id].value)??current.ids.find(id=>!cells[id].value);
      const complete=solved(focus);
      if(next!=null)cursor=next;
      else if(complete){
        for(let i=1;i<words.length;i++){
          const j=(focus+i)%words.length;
          if(!solved(j)){setWord(j);break;}
        }
      } else cursor=current.ids[(index+1)%5];
      paint(complete?'Слово угадано!':hint?'Открыта одна буква':next==null?'Проверь это слово':'');
    }
    function erase(){
      const ids=words[focus].ids;
      if(!cells[cursor].value)cursor=ids[Math.max(0,ids.indexOf(cursor)-1)];
      cells[cursor].value='';
      cells[cursor].error=false;
      paint('');
    }
    card.onclick=e=>{
      if(finished)return;
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const d=b.dataset;
      if('cwCell' in d){
        const id=Number(d.cwCell), a=cells[id].owners;
        setWord((id===cursor?a.find(n=>n!==focus):a.find(n=>n===focus))??a[0],id);
        paint(a.length>1?'Ещё раз для смены направления':'');
      }else if('cwClue' in d){setWord(Number(d.cwClue));paint('');}
      else if('cwKey' in d)write(d.cwKey);
      else if('cwErase' in d)erase();
      else if('cwHelp' in d&&hints>0&&!solved(focus)){
        if(cells[cursor].value===cells[cursor].answer)cursor=first(focus);
        --hints;
        write(cells[cursor].answer,true);
      }else if('cwCheck' in d){
        cells.forEach(c=>{c.error=!!wrong(c);});
        const error=cells.findIndex(c=>c.error);
        const id=error>=0?error:cells.findIndex(c=>c.answer&&!c.value);
        if(id>=0)setWord(cells[id].owners[0],id);
        paint(error>=0?'Исправь отмеченные буквы':'Пока верно, заполни пустые клетки');
      }
    };
    card.onkeydown=e=>{
      if(finished||e.ctrlKey||e.altKey||e.metaKey)return;
      const key=e.key.toUpperCase().replace('Ё','Е');
      if(key==='BACKSPACE'){e.preventDefault();erase();}
      else if(alphabet.includes(key)){e.preventDefault();write(key);}
    };
    paint();
    return ()=>{finished=true;card.onclick=card.onkeydown=null;};
  };
})();
