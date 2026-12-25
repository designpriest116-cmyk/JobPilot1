export default function SectionHead({ kicker, title, description, className = "" }) {
  return (
    <div className={`mx-auto mb-11 max-w-[700px] text-center ${className}`}>
      <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-violet">{kicker}</span>
      <h2 className="mt-3 text-[clamp(1.9rem,4vw,2.85rem)] font-extrabold leading-[1.1] tracking-[-0.05em]">
        {title}
      </h2>
      {description ? <p className="mt-4 text-[15.5px] leading-relaxed text-muted-foreground">{description}</p> : null}
    </div>
  );
}