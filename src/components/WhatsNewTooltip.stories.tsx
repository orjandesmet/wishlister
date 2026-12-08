import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { fn } from "storybook/test";
import { whatsNew } from "../whatsNew.ts";
import { WhatsNewTooltip, type WhatsNewTooltipProps } from "./WhatsNewTooltip.tsx";

const anchor = "--story-whats-new";

/** A stand-in for the new element: the tooltip sits against it. */
function WithTarget(props: WhatsNewTooltipProps & { low?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        "min-height": "420px",
        "align-items": props.low ? "flex-end" : "flex-start",
        "justify-content": "flex-end",
      }}
    >
      <button type="button" style={{ "anchor-name": anchor }}>
        Settings
      </button>
      <WhatsNewTooltip {...props} />
    </div>
  );
}

const meta = {
  title: "App/WhatsNewTooltip",
  component: WhatsNewTooltip,
  args: { entry: whatsNew[0], anchor, placement: "below", onDismiss: fn() },
  argTypes: { placement: { control: "inline-radio", options: ["above", "below"] } },
  render: (args) => <WithTarget {...args} />,
} satisfies Meta<typeof WhatsNewTooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A small change, pointed out on its element. Here at the right edge: the tooltip
 * slides left to stay inside the page. Got it or Escape closes it.
 */
export const BelowTheElement: Story = {};

/** For an element low on the screen, like the tab bar on a phone. */
export const AboveTheElement: Story = {
  args: { placement: "above" },
  render: (args) => <WithTarget {...args} low />,
};
