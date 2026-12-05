import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { attendanceTime, type AttendanceEmployee, type AttendanceEvent } from '@/lib/attendance';
export default function AttendanceMap({points,employees}:{points:AttendanceEvent[];employees:AttendanceEmployee[]}){
 const container=useRef<HTMLDivElement|null>(null);const map=useRef<L.Map|null>(null);const markers=useRef<L.LayerGroup|null>(null);const framed=useRef(false);
 useEffect(()=>{if(!container.current)return;const m=L.map(container.current).setView([23,-102],5);map.current=m;markers.current=L.layerGroup().addTo(m);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(m);return()=>{m.remove();map.current=null;markers.current=null;framed.current=false;};},[]);
 useEffect(()=>{if(!map.current||!markers.current)return;markers.current.clearLayers();const coords:L.LatLngExpression[]=[];
  const color=getComputedStyle(document.documentElement).getPropertyValue('--attendance-entry').trim();
  points.forEach(p=>{if(p.latitude===null||p.longitude===null)return;const at:L.LatLngExpression=[p.latitude,p.longitude];coords.push(at);const text=document.createElement('div');text.textContent=`${employees.find(e=>e.id===p.employee_id)?.name??'Empleado'} · ${p.lot??'Ubicación registrada'} · ${attendanceTime(p.occurred_at)}`;L.circleMarker(at,{radius:9,color:`hsl(${color})`,fillOpacity:.8}).bindPopup(text).addTo(markers.current as L.LayerGroup);});
  if(coords.length&&!framed.current){map.current.fitBounds(L.latLngBounds(coords),{padding:[30,30],maxZoom:16});framed.current=true;}
 },[points,employees]);
 return <div ref={container} className="attendance-map" aria-label="Ubicaciones registradas de empleados en campo"/>;
}
