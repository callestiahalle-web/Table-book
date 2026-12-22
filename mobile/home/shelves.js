'use strict';
// Horizontal surfaces measured in the six House.blend scenes. All dimensions
// are in metres. Append after the original camera proxies to preserve old saves.
const HomeShelves=(()=>{
 const mantel={
   // top, front edge, nearest part of the chimney above the shelf
   standard:[1.448,12.260,12.377],winter:[1.443,12.213,12.413],
   provence:[1.456,12.231,12.382],lemon:[1.456,12.234,12.325],
   modern:[1.406,12.254,12.394],tavern:[1.457,12.143,12.320]
 };
 const sideShelf={standard:.150,winter:.148,provence:.148,lemon:.137,modern:.054};
 const hamper={standard:.512,winter:.522,provence:.547,lemon:.461,modern:.513};

 function attach(look,views){
   function add(view,id,name,z,x,y,X,Y,flags={}){
     const c=views[view];
     if(!c||c.areas.some(a=>a.id===id))return;
     const poly=[[x,y],[X,y],[X,Y],[x,Y]];
     c.areas.push({i:c.areas.length,id,name,z,poly,cache:new Map(),extra:true,small:true,...flags})
   }
   if(views.Kitchen){
     // Keep the tap and every pot location clear, including the fourth pot.
     // The same coordinates are used by the close-up at the kitchen window.
     for(const [id,y,Y] of [['Left',1.520,1.661],['Middle',1.911,2.064],['Tap',2.313,2.438]]){
       add('Kitchen','kitchenSill'+id,'Подоконник у горшков',1.0225,.110,y,.276,Y,{sill:true,maxHeight:.180})
     }
     add('Kitchen','sideWindow','Боковой подоконник',.887,1.421,.012,3.012,.145);
     // Only the two open ends of the cabinets. Leave the glazed doors alone.
     for(const [side,y] of [['Left',1.222],['Right',3.580]]){
       for(const [level,z] of [1.559,1.826,2.082].entries()){
         add('Kitchen','arch'+side+level,'Полка у арки',z,.142,y,.325,y+.203,{maxHeight:.224})
       }
     }
     add('Kitchen','cookCounter','Столешница у плиты',.900,1.021,4.355,1.660,4.822,{small:false});
     add('Kitchen','coolCounter','Столешница у холодильника',.900,2.340,4.350,2.867,4.647,{small:false})
   }
   if(views.Living){
     const [z,x,X]=mantel[look];
     add('Living','mantel','Каминная полка',z,x,1.753,X,2.802);
     // Clear space beside the stack. The closed books also have flat tops.
     add('Living','library','Книжная полка',1.590,12.601,4.039,12.748,4.152,{maxHeight:.292});
     add('Living','libraryStack','Стопка книг',1.704,12.631,4.169,12.778,4.375,{maxHeight:.181});
     for(const view of ['Living','Sofa']){
       add(view,'livingSill','Подоконник за диваном',.887,9.418,.012,11.115,.145)
     }
     // Only visible from the front. Behind the sofa arm in the wide shot.
     if(sideShelf[look])add('Sofa','underDrawer','Полка под ящиком',sideShelf[look],8.594,.750,8.876,.907,{maxHeight:.135})
   }
   if(views.Bedroom){
     add('Bedroom','bedroomSill','Подоконник над комодом',1.058,12.745,6.372,12.879,7.535);
     add('Bedroom','farLamp','Тумба у дальней лампы',.590,11.487,4.982,11.604,5.183,{maxHeight:.165})
   }
   if(views.Bath){
     add('Bath','bathSill','Подоконник над ванной',1.673,.010,6.778,.096,7.929);
     add('Bath','bathShelf','Полка у душа',.820,.805,5.239,1.014,5.532,{maxHeight:.310})
   }
   // The tavern basket has a raised handle in the centre of its lid.
   if(views.Bench&&hamper[look])add('Bench','hamper','Крышка корзины',hamper[look],4.354,6.614,4.666,6.816);
   if(views.Terrace){
     // Two exposed strips of timber floor, clear of the rug, chairs and snow.
     for(const [id,x,y,X,Y] of [['deckLeft',1.159,11.020,1.418,11.437],['deckRight',4.831,10.377,5.401,11.437]]){
       add('Terrace',id,'Настил террасы',-.025,x,y,X,Y,{floor:true});
       add('Facade',id,'Настил террасы',-.025,x,y,X,Y,{floor:true,proxy:true,mask:'Facade'})
     }
   }
 }
 return {attach}
})();
