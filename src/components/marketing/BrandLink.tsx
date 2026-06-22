import { ChevronLogo } from "./ChevronLogo";

type BrandLinkProps = {
  className?: string;
  accentClassName?: string;
};

export function BrandLink({ className, accentClassName }: BrandLinkProps) {
  return (
    <a href="#" className={`brand ${className ?? ""}`.trim()}>
      <ChevronLogo />
      <b>Rankhackers</b>
      <i className={accentClassName}>.io</i>
    </a>
  );
}
