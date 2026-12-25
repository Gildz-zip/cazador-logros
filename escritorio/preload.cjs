// Puente mínimo entre la interfaz y el proceso principal. Solo existe lo que aparece aquí.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('escritorio', {
  inicio: () => ipcRenderer.invoke('inicio'),
  actualizar: () => ipcRenderer.invoke('actualizar'),
  conectar: (clave, perfil) => ipcRenderer.invoke('conectar', clave, perfil),
  borrarClave: () => ipcRenderer.invoke('borrar-clave'),
  ajustar: (cual, si) => ipcRenderer.invoke('ajustar', cual, si),
  encima: si => ipcRenderer.invoke('encima', si),
  igdb: (id, secreto) => ipcRenderer.invoke('igdb', id, secreto),
  vaciarImagenes: () => ipcRenderer.invoke('vaciar-imagenes'),
  bajarImagenes: (todos, empezados) => ipcRenderer.invoke('bajar-imagenes', todos, empezados),
  instalar: () => ipcRenderer.invoke('instalar'),
  jugar: id => ipcRenderer.invoke('jugar', id),
  alCambiar: f => { ipcRenderer.on('situacion', (_, s) => f(s)); },
  alPartida: f => { ipcRenderer.on('partida', (_, p) => f(p)); },
  alActualizar: f => { ipcRenderer.on('act', (_, a) => f(a)); },
  alBajar: f => { const g = (_, p) => f(p); ipcRenderer.on('bajando', g); return () => ipcRenderer.off('bajando', g); },
  alIr: f => { ipcRenderer.on('ir', (_, ruta) => f(ruta)); },
});
