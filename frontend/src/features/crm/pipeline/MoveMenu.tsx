import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "@/shared/ui/IconButton";
import { STAGES, type Stage } from "@/features/crm/common";
import styles from "./MoveMenu.module.css";

type Props = {
  name: string;
  stage: Stage;
  index: number;
  /** The number of cards in the column. */
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Asks for the card to go to `index` in `stage`'s column. */
  onMove: (stage: Stage, index: number) => void;
  /** Called after a move instead of handing the focus back to the button. */
  onMovedFocus: () => void;
};

/**
 * The card's **Move** menu, opened by its button or by M on the card:
 * "Move to stage…" puts the card at the top of another column, and "Move up"
 * and "Move down" move it one place.
 */
export function MoveMenu({ name, stage, index, count, open, onOpenChange, onMove, onMovedFocus }: Props) {
  const { t } = useTranslation("pipeline");
  const moved = useRef(false);
  const move = (to: Stage, at: number) => {
    moved.current = true;
    onMove(to, at);
  };

  return (
    <DropdownMenu.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenu.Trigger asChild>
        <IconButton
          label={t("card.move", { name })}
          icon={<ArrowLeftRight />}
          size="small"
          className={styles.trigger}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={styles.content}
          align="end"
          sideOffset={4}
          onCloseAutoFocus={(event) => {
            // After a move the card may be in another column, so the focus goes to the card.
            if (moved.current) {
              event.preventDefault();
              moved.current = false;
              onMovedFocus();
            }
          }}
        >
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger className={styles.item}>
              <span>{t("menu.toStage")}</span>
              <ChevronRight className={styles.icon} aria-hidden="true" />
            </DropdownMenu.SubTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.SubContent className={styles.content} sideOffset={4} alignOffset={-4}>
                {STAGES.filter((other) => other !== stage).map((other) => (
                  <DropdownMenu.Item
                    key={other}
                    className={`${styles.item} ${styles.stageItem}`}
                    onSelect={() => move(other, 0)}
                  >
                    <span className={styles.swatch} data-stage={other} aria-hidden="true" />
                    {t(`common:stages.${other}`)}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
          <DropdownMenu.Item className={styles.item} disabled={index <= 0} onSelect={() => move(stage, index - 1)}>
            <span>{t("menu.up")}</span>
            <ArrowUp className={styles.icon} aria-hidden="true" />
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={styles.item}
            disabled={index >= count - 1}
            onSelect={() => move(stage, index + 1)}
          >
            <span>{t("menu.down")}</span>
            <ArrowDown className={styles.icon} aria-hidden="true" />
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
