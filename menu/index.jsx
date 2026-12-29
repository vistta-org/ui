import { Component, Element, Ref } from "@vistta/js";
import Button from "../button";
import Dropdown from "../dropdown";
import { Style, style as globalStyle } from "../utils";

/**
 * @typedef {Omit<import("../button").ButtonProps, "type">} ButtonProps
 * @typedef {Omit<import("../dropdown").DropdownProps, "type">} DropdownProps
 *
 * @typedef {(Omit<ButtonProps, "ref"> & { items?: (MenuItem | null | false)[], divider?: boolean }) | JSX.Element} MenuItem
 *
 * @typedef {ButtonProps & {
 *  items?: (MenuItem | null | false)[],
 *  type?: "horizontal" | "vertical",
 *  align?: "left" | "right" | "top" | "bottom",
 *  limit?: number,
 *  trigger?: "click" | "hover",
 *  close?: "auto" | ((e: MouseEvent) => boolean),
 *  position?: import("../utils").CompositePosition,
 *  dropdown: DropdownProps,
 *  onOpen?: () => void,
 *  onClose?: () => void,
 * }} MenuProps
 */

/**
 * @extends {Component<MenuProps>}
 */
class Menu extends Component {
  visibleIndex = -1;
  itemRefs = [];
  #overflowButton;

  static set style(value) {
    globalStyle.update("menu", value);
  }

  static get style() {
    return globalStyle.value?.menu || {};
  }

  globalStyle = globalStyle();

  get dropdownStyleObj() {
    return Style.ensureObject(this.dropdown?.style);
  }

  get dropdownButtonStyleObj() {
    return Style.ensureObject(this.dropdown?.button?.style);
  }

  #registerContainer(element) {
    this.observer?.disconnect();
    if (!element) return;
    this.observer = new ResizeObserver(() => this.#checkOverflow(element));
    this.observer.observe(element);
    for (const item of this.itemRefs) {
      if (item) this.observer.observe(item);
    }
  }

  #registerItem(index, element) {
    if (!element) return;
    this.itemRefs[index] = element;
    if (this.observer) this.observer.observe(element);
  }

  #registerOverflow(element) {
    this.#overflowButton = element;
    if (element && this.observer) this.observer.observe(element);
  }

  #partitionItems() {
    const items = /** @type {MenuItem[]} */ (
      (this.items || []).filter(
        (item) => item !== null && item !== undefined && item !== false,
      )
    );
    const limit =
      typeof this.limit === "number" ? Math.max(0, this.limit) : Infinity;
    /** @type {MenuItem[]} */
    const inline = [];
    /** @type {MenuItem[]} */
    const overflow = [];
    let count = 0;

    for (const item of items) {
      // @ts-ignore
      if (!(item instanceof Element) && item.divider) {
        if (count < limit) inline.push(item);
        else overflow.push(item);
      } else if (count < limit) {
        inline.push(item);
        count++;
      } else {
        overflow.push(item);
      }
    }

    return { inline, overflow };
  }

  #inlineItems() {
    return this.#partitionItems().inline;
  }

  #overflowItems() {
    return this.#partitionItems().overflow;
  }

  #isEndAligned() {
    return this.type === "horizontal"
      ? this.align === "right"
      : this.align === "bottom";
  }

  #isOverflowed(index) {
    return this.visibleIndex >= 0 && index >= this.visibleIndex;
  }

  #checkOverflow(element) {
    const inlineItems = this.#inlineItems();
    const hasAlwaysOverflow = this.#overflowItems().length > 0;
    this.itemRefs.length = inlineItems.length;

    const horizontal = this.type === "horizontal";
    const containerSize =
      element.getBoundingClientRect()[horizontal ? "width" : "height"];
    const computedStyle = window.getComputedStyle(element);
    const gap = parseFloat(computedStyle.gap) || 0;
    const paddingStart =
      parseFloat(computedStyle[horizontal ? "paddingLeft" : "paddingTop"]) || 0;
    const paddingEnd =
      parseFloat(
        computedStyle[horizontal ? "paddingRight" : "paddingBottom"],
      ) || 0;

    const ends = [];
    let cursor = paddingStart;
    let hasItem = false;
    for (let i = 0; i < this.itemRefs.length; i++) {
      const item = this.itemRefs[i];
      if (!item) continue;
      const size =
        item.getBoundingClientRect()[horizontal ? "width" : "height"];
      if (hasItem) cursor += gap;
      cursor += size;
      ends[i] = cursor;
      hasItem = true;
    }

    if (!hasItem) {
      if (hasAlwaysOverflow) this.visibleIndex = 0;
      return;
    }

    if (!hasAlwaysOverflow && cursor + paddingEnd <= containerSize + 0.5) {
      this.visibleIndex = this.itemRefs.length;
      return;
    }

    const overflowSize = this.#overflowButton
      ? this.#overflowButton.getBoundingClientRect()[
          horizontal ? "width" : "height"
        ]
      : 40;
    const space = containerSize - paddingEnd - overflowSize - gap;
    for (let i = this.itemRefs.length - 1; i >= 0; i--) {
      const end = ends[i];
      if (end === undefined) continue;
      if (space + 0.5 < end) continue;
      this.visibleIndex = i + 1;
      return;
    }
    this.visibleIndex = 0;
  }

  render() {
    if (this.items?.length === 0) return null;
    return (
      <div
        id={this.id}
        ref={Ref.forward(this.ref, this.#registerContainer.bind(this))}
        style={Style.assign(
          {
            container: "default",
            position: "relative",
            minWidth: this.type === "horizontal" ? 0 : undefined,
            minHeight: this.type !== "horizontal" ? 0 : undefined,
            flexDirection: this.type === "horizontal" ? "row" : "column",
            flexWrap: "nowrap",
            justifyContent: this.#isEndAligned() ? "flex-end" : "flex-start",
            padding: "calc($spacing / 4)",
            gap: "calc($spacing / 4)",
            background: "default",
            radius: "rounded",
            border: "default",
            overflow: "clip",
            "> button": {
              background: "inherit",
            },
            "> *": {
              col: this.type === "horizontal" ? "auto" : "full",
            },
            // Out of flow but still measurable by #checkOverflow.
            "> [data-overflow]": {
              position: "absolute",
              visibility: "hidden",
              pointerEvents: "none",
            },
          },
          this.globalStyle.menu || {},
          this.style,
        )}
      >
        {this.#inlineItems().reduce((acc, props, index) => {
          if (props instanceof Element)
            return [
              // @ts-ignore
              ...acc,
              <div
                ref={this.#registerItem.bind(this, index)}
                data-overflow={this.#isOverflowed(index)}
              >
                {props}
              </div>,
            ];
          // @ts-ignore
          if (props.divider)
            return [
              ...acc,

              <div
                ref={this.#registerItem.bind(this, index)}
                data-overflow={this.#isOverflowed(index)}
                style={
                  this.type === "horizontal"
                    ? {
                        divider: "vertical",
                        height: "10rem!",
                        width: "1px!",
                        m: 0,
                      }
                    : {
                        divider: "horizontal",
                        height: "1px!",
                        width: "10rem!",
                        m: 0,
                      }
                }
              />,
            ];
          // @ts-ignore
          if (props?.items)
            return [
              ...acc,
              // @ts-ignore
              <Dropdown
                {...props}
                style={Style.assign(
                  { variant: "basic", align: "bottom" },
                  // @ts-ignore
                  props?.style,
                )}
                data-overflow={this.#isOverflowed(index)}
                ref={
                  props["ref"]
                    ? Ref.forward(
                        props["ref"],
                        this.#registerItem.bind(this, index),
                      )
                    : this.#registerItem.bind(this, index)
                }
              />,
            ];
          return [
            ...acc,
            <Button
              {...props}
              // @ts-ignore
              style={Style.assign({ variant: "basic" }, props?.style)}
              data-overflow={this.#isOverflowed(index)}
              ref={
                props["ref"]
                  ? Ref.forward(
                      props["ref"],
                      this.#registerItem.bind(this, index),
                    )
                  : this.#registerItem.bind(this, index)
              }
            />,
          ];
        }, [])}
        {(() => {
          const inlineItems = this.#inlineItems();
          const overflowItems = this.#overflowItems();
          const hasOverflowed =
            this.visibleIndex >= 0 && this.visibleIndex < inlineItems.length;
          if (!hasOverflowed && overflowItems.length === 0) return null;
          return (
            <Dropdown
              ref={this.#registerOverflow.bind(this)}
              {...(this.dropdown || {})}
              icon={this.dropdown?.icon || "e5d2"}
              style={Style.assign(
                {
                  variant: "basic",
                  align: "bottom",
                  "> button": {
                    background: "none",
                  },
                },
                this.dropdownStyleObj,
              )}
              button={{
                ...(this.dropdown?.button || {}),
                style: Style.assign(
                  { background: "inherit" },
                  this.dropdownButtonStyleObj,
                ),
              }}
              items={
                /** @type {any} */ ([
                  ...(hasOverflowed
                    ? inlineItems.slice(this.visibleIndex)
                    : []),
                  ...overflowItems,
                ])
              }
            />
          );
        })()}
      </div>
    );
  }
}

export default Menu;
