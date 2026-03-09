import '@testing-library/jest-dom';

// jsdom does not implement HTMLDialogElement.showModal() / .close()
// Polyfill them so tests using the <dialog> element work correctly.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
}
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
}
