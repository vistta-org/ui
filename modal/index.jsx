import { Component, Ref } from "@vistta/js";
import Button from "../button/index.jsx";
import { Style, style as globalStyle } from "../utils.js";

const HANDLED_PROPS = ["ref", "open", "title", "actions", "style", "onClose"];

/**
 * @typedef {import("../button/index.jsx").ButtonProps} ButtonProps
 * @typedef {Omit<JSX.EventHandlers, "onClose"> & {
 *  id?: string,
 *  ref?: Ref<HTMLDialogElement> | ((element: HTMLDialogElement) => void),
 *  open?: boolean,
 *  inert?: boolean,
 *  title?: string | undefined,
 *  actions?: ButtonProps[],
 *  style?: JSX.Style,
 *  onClose?: () => void,
 * }} ModalProps
 */

/**
 * @extends {Component<ModalProps>}
 */
class Modal extends Component {
  #node;
  #close;

  static set style(value) {
    globalStyle.update("modal", value);
  }

  static get style() {
    return globalStyle.value?.modal || {};
  }

  globalStyle = globalStyle();

  #register(element) {
    this.#node = element;
    if (this.open)
      requestAnimationFrame(
        () => this.#node.isConnected && this.#node.showModal(),
      );
    element.show = () => (this.open = true);
    this.#close = element.close?.bind?.(element);
    element.close = () => (this.open = false);
    element.addEventListener("close", () => {
      if (this.onClose) this.onClose();
    });
  }

  onUpdate(prev) {
    if (prev.open === this.open) return;
    if (this.open) {
      Style.stopExit(this.#node);
      this.#node?.showModal();
    } else Style.waitForExit(this.#node).then(() => this.#close());
  }

  render() {
    return (
      <dialog
        ref={Ref.forward(this.ref, this.#register.bind(this))}
        style={Style.assign(
          {
            container: "center",
            width: "fit-content",
            maxWidth: "min(600px, calc(100vw - 8rem))",
            maxHeight: "calc(100vh - 8rem)",
            overflow: "clip auto",
            p: "calc($spacing * 2)",
            gap: "calc($spacing * 2)",
            animate: "fade",
          },
          this.globalStyle.modal || {},
          this.style,
        )}
        {...this.props(...HANDLED_PROPS)}
      >
        {this.title && (
          <h5 style="col:full; mb:$spacing; p:0 $spacing $spacing">
            {this.title}
          </h5>
        )}
        {this.children}
        {this.actions && this.actions.length > 0 && (
          <div style="col:full; container:end; gap:inherit;">
            {this.actions.reduce((acc, action) => {
              if (action) acc.push(<Button {...action} />);
              return acc;
            }, [])}
          </div>
        )}
      </dialog>
    );
  }
}

export default Modal;
