// Va antes que nada: si se abre como app, la entrada empieza donde acaba la pantalla de arranque de iOS.
if (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) document.documentElement.classList.add('instalada');
