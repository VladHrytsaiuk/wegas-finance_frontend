import toast from "react-hot-toast";
import styled from "styled-components";

// Сповіщення про дію, яку легко зробити випадково: з кнопкою «Повернути».

const Line = styled.span`
  display: flex;
  align-items: center;
  gap: 12px;

  button {
    min-height: 44px;
    margin: -10px -8px -10px 0;
    padding: 0 8px;
    border: none;
    border-radius: 10px;
    background: none;
    font: inherit;
    font-weight: 600;
    white-space: nowrap;
    color: var(--m-accent);
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }
`;

export function undoToast(text: string, onUndo: () => void, label = "Повернути") {
  toast.success(
    (t) => (
      <Line>
        {text}
        <button
          type="button"
          onClick={(e) => {
            // Під пальцем таймер сповіщень на паузі. Це зникне раніше, ніж палець
            // «вийде» з нього, і наступні висіли б вічно: знімаємо паузу самі.
            e.currentTarget.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
            toast.dismiss(t.id);
            onUndo();
          }}
        >
          {label}
        </button>
      </Line>
    ),
    { duration: 6000 },
  );
}
