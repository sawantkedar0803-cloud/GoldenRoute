import type { SVGProps } from "react";

export function AppLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={500}
      height={500}
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      {...props}
    >
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 26h17a5 5 0 0 0 0-10H10a5 5 0 0 1 0-10h14m-4-4 5 4-5 4"
      />
      <circle cx="5" cy="26" r="4" />
    </svg>
  );
}
