// Puente mínimo entre la interfaz y el proceso principal. Solo existe lo que aparece aquí.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('escritorio', {
  inicio: () => ipcRenderer.invoke('inicio'),
  actualizar: () => ipcRenderer.invoke('actualizar'),
  conectar: (clave, perfil) => ipcRenderer.invoke('conectar', clave, perfil),
  borrarClave: () => ipcRenderer.invoke('borrar-clave'),
  avisos: si => ipcRenderer.invoke('avisos', si),
  jugar: id => ipcRenderer.invoke('jugar', id),
  alCambiar: f => { ipcRenderer.on('situacion', (_, s) => f(s)); },
  alIr: f => { ipcRenderer.on('ir', (_, ruta) => f(ruta)); },
});
