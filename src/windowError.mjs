// Browser notices that arrive as a window 'error' event but are not failures of the app.
// "ResizeObserver loop ...": a size changed again while sizes were being measured, so the browser put the rest off to
// the next frame. Nothing is lost; it must not be logged as an error or reported to the administrator.
export const isHarmlessWindowError = message => typeof message === 'string' && /^(Uncaught )?ResizeObserver loop /.test(message);
