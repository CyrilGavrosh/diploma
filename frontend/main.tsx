import {useEffect,useState,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {GraduationCap,Heart,MapPin,Search,SlidersHorizontal,Map as MapIcon,List,ArrowUpRight,Check,Eye,X,Landmark,School,BookOpen,ChevronDown,Menu,Accessibility} from 'lucide-react'
import CampusMap from './Map'
import '@fontsource-variable/manrope'
import './style.css'

export type Building={id:number,institution:number,name:string,kind:string,city:string,address:string,lat:number|null,lng:number|null,website:string,description:string,specialties:string[],conditions:Record<string,boolean|null>}
type Catalog={items:Building[],features:string[],cities:string[],specialties:string[]}
const toggle=<T,>(list:T[],x:T)=>list.includes(x)?list.filter(y=>y!==x):[...list,x]
function App(){
 const [data,set]=useState<Catalog>(),[error,fail]=useState(false)
 const [q,query]=useState(''),[city,choose]=useState(''),[spec,study]=useState(''),[features,filter]=useState<string[]>([])
 const [map,showMap]=useState(false),[extra,expand]=useState(false),[saved,only]=useState(false),[menu,nav]=useState(false)
 const [favs,save]=useState<number[]>(()=>JSON.parse(localStorage.chanceFavs||'[]'))
 const [contrast,access]=useState(localStorage.chanceContrast==='true')
 const [selected,open]=useState(0),dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{fetch('/api/catalog/').then(r=>{if(!r.ok)throw Error();return r.json()}).then(set).catch(()=>fail(true))},[])
 useEffect(()=>{localStorage.chanceFavs=JSON.stringify(favs)},[favs])
 useEffect(()=>{document.body.classList.toggle('contrast',contrast);localStorage.chanceContrast=String(contrast)},[contrast])
 useEffect(()=>{if(selected)dialog.current?.showModal()},[selected])
 const rows=useMemo(()=>data?.items.filter(b=>(!saved||favs.includes(b.institution))&&(!city||city===b.city)&&(!spec||b.specialties.includes(spec))&&features.every(x=>b.conditions[x]===true)&&[b.kind,b.name,b.city,b.address,...b.specialties].join(' ').toLowerCase().includes(q.trim().toLowerCase()))||[],[data,saved,favs,q,city,spec,features])
 const schools=rows.filter((b,i)=>rows.findIndex(x=>x.institution===b.institution)===i)
 const current=data?.items.find(b=>b.institution===selected)
 const reset=()=>{query('');choose('');study('');filter([])}
 const go=(id:string)=>{nav(false);requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView())}
 const favorite=(b:Building)=><button className="heart" aria-label={'Избранное — '+b.name} aria-pressed={favs.includes(b.institution)} onClick={()=>save(toggle(favs,b.institution))}><Heart fill={favs.includes(b.institution)?'currentColor':'none'}/></button>
 const demo=data?.items.some(b=>b.name==='Альфа'&&b.address==='ул. Учебная, 1'||b.name==='Гамма'&&b.id===4||b.name==='Бета'&&b.id===3)
 return <>
 <header id="top"><div className="wrap bar">
 <a className="brand" href="/" aria-label="Шанс, главная"><i><GraduationCap/></i>Шанс</a>
 <nav className={menu?'visible':''}>
 <button onClick={()=>{only(false);reset();showMap(false);go('top')}}>Главная</button>
 <button onClick={()=>{only(false);showMap(false);go('results')}}>Учреждения</button>
 <button onClick={()=>{only(false);showMap(true);go('results')}}>Карта</button>
 <button onClick={()=>{open(-1);nav(false)}}>О проекте</button></nav>
 <div className="actions"><button aria-label="Повышенная контрастность" title="Повышенная контрастность" aria-pressed={contrast} onClick={()=>access(!contrast)}><Eye/></button>
 <button aria-label="Избранное" className="saved" aria-pressed={saved} onClick={()=>{reset();only(!saved);go('results')}}><Heart/><span>Избранное</span>{favs.length||''}</button>
 <button className="mobile" aria-label="Меню" aria-expanded={menu} onClick={()=>nav(!menu)}><Menu/></button></div>
 </div></header>
 <main className="wrap">
 <section className="hero"><div className="art"/><div className="intro">
 <h1>Образование<br/>без <em>барьеров</em></h1>
 <p>Найдите вуз или колледж Беларуси с подходящими условиями обучения и доступной средой.</p></div>
 <form onSubmit={e=>{e.preventDefault();go('results')}}>
 <label><Search/><input aria-label="Поиск" placeholder="Название или специальность" value={q} onChange={e=>query(e.target.value)}/></label>
 <label><MapPin/><select aria-label="Город" value={city} onChange={e=>choose(e.target.value)}><option value="">Все города</option>{data?.cities.map(x=><option key={x}>{x}</option>)}</select><ChevronDown/></label>
 <button type="button" aria-expanded={extra} onClick={()=>expand(!extra)}><SlidersHorizontal/>Фильтры {features.length+Number(!!spec)||''}</button>
 <button className="primary">Найти</button></form></section>
 {extra&&<div className="filters"><label>Специальность <select value={spec} onChange={e=>study(e.target.value)}><option value="">Все</option>{data?.specialties.map(x=><option key={x}>{x}</option>)}</select></label>
 {data?.features.map(x=><label key={x}><input type="checkbox" checked={features.includes(x)} onChange={()=>filter(toggle(features,x))}/>{x}</label>)}<button onClick={reset}>Сбросить</button></div>}
 <section id="results"><div className="heading"><h2>{saved?'Избранное':'Учреждения образования'} <small aria-live="polite">{schools.length}</small></h2>
 <div className="tabs"><button aria-pressed={!map} onClick={()=>showMap(false)}><List/>Список</button><button aria-pressed={map} onClick={()=>showMap(true)}><MapIcon/>Карта</button></div></div>
 {!extra&&(features.length>0||spec)&&<button className="clear" onClick={reset}>{[spec,...features].filter(Boolean).join(' · ')} <X/></button>}
 {error?<p role="alert">Каталог недоступен. <a href="/">Повторить</a></p>:!data?<p>Загружаем каталог…</p>:!rows.length?<div className="empty"><h3>{saved&&!favs.length?'Нажмите на сердце, чтобы сохранить учреждение':'Совпадений нет'}</h3><button className="primary" onClick={()=>{reset();only(false)}}>Показать все учреждения</button></div>:
 <div className={map?'split':''}>
 {map&&<CampusMap rows={rows} open={open}/>}
 <div className="cards">{schools.map(b=>{
 const group=rows.filter(x=>x.institution===b.institution)
 return <article key={b.institution}>
 <div className="row"><i className={'icon c'+b.institution%3}>{b.kind==='Колледж'?<School/>:b.institution%2?<Landmark/>:<BookOpen/>}</i>
 <div><h3><button onClick={()=>open(b.institution)}>{b.kind} «{b.name}»</button></h3><div className="sub"><MapPin/>{[...new Set(group.map(x=>x.city))].join(', ')}</div></div>{favorite(b)}</div>
 <p>{b.specialties.join(' · ')||'Специальности уточняются'}</p>
 <div className="tags">{group.map(x=><div key={x.id}>{group.length>1&&<small>{x.address}</small>}{data.features.filter(f=>x.conditions[f]).map(f=><span key={f}><Check/>{f}</span>)}</div>)}</div>
 <button className="more" onClick={()=>open(b.institution)}>Подробнее <ArrowUpRight/></button></article>})}</div></div>}
 {demo&&<p className="note">Демонстрационные данные. Названия, адреса и точки на карте условные.</p>}</section>
 </main>
 <dialog ref={dialog} onClose={()=>open(0)} aria-labelledby="title"><button className="close" aria-label="Закрыть" onClick={()=>dialog.current?.close()}><X/></button>
 {current?<><h2 id="title">{current.kind} «{current.name}»</h2><p>{current.description}</p><p>Специальности учреждения — {current.specialties.join(', ')||'нет данных'}</p>
 {data?.items.filter(x=>x.institution===selected).map(b=><section key={b.id}><h3>{b.city}, {b.address}</h3>{data.features.map(x=><p key={x}>{x} — {b.conditions[x]==null?'нет данных':b.conditions[x]?'есть':'нет'}</p>)}</section>)}
 {current.website?.startsWith('https://')&&<a href={current.website}>Сайт учреждения</a>}</>:<><Accessibility/><h2 id="title">О проекте «Шанс»</h2><p>Помогаем абитуриентам Беларуси найти подходящие условия обучения. Все выбранные условия проверяются в одном корпусе. Место занятий уточняйте в приёмной комиссии.</p><p>Избранное хранится в этом браузере. Кнопка с глазом включает повышенную контрастность.</p></>}</dialog></>
}
createRoot(document.getElementById('root')!).render(<App/>)
