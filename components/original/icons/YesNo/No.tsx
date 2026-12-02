function No({ active, no = "no", onClick }: { active?: boolean; no?: string; onClick?: () => void }) {
  const fill = active ? "#ffffff" : "#000000";
  const stroke = active ? "#000000" : "#ffffff";
  return (
    <button
      type="button"
      className="yes-no-option"
      aria-pressed={active}
      onClick={onClick}
      style={
        active ? { backgroundColor: "#fff", color: "#000" } : undefined
      }
    >
      <svg aria-hidden="true" focusable="false"
        width="75"
        height="75"
        viewBox="0 0 75 75"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="37.5" cy="37.5" r="37" fill={fill} stroke={stroke} />
      </svg>
      {no}
    </button>
  );
}

export default No;
