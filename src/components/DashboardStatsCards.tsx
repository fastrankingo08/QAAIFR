type StatItem = {
  label: string;
  value: string;
  deltaText: string;
  deltaClassName: string;
  cardClassName?: string;
  valueClassName?: string;
};

interface DashboardStatsCardsProps {
  stats: StatItem[];
}

const DashboardStatsCards = ({ stats }: DashboardStatsCardsProps) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`rounded-xl p-4 border shadow-[0_1px_3px_rgba(16,24,40,0.08)] bg-white border-gray-200 dark:bg-gray-900 dark:border-gray-700 ${stat.cardClassName ?? ""}`}
        >
          <div className="text-[14px] leading-[22px] font-normal text-[#202020] dark:!text-black mb-1">
            {stat.label}
          </div>
          <div className="flex items-start justify-between gap-3">
            <div
              className={`text-[32px] leading-[40px] font-semibold ${stat.valueClassName ?? "text-[#202020] dark:!text-black"}`}
            >
              {stat.value}
            </div>
            <div className={`text-[11px] leading-tight text-right dark:!text-black ${stat.deltaClassName}`}>
              {(() => {
                const parts = stat.deltaText.split(" From Last Month");
                if (parts.length > 1) {
                  return (
                    <>
                      <div className="text-[10px] leading-[12px] font-bold">
                        {parts[0]}
                      </div>
                      <div className="text-[10px] leading-[12px] text-gray-500 dark:!text-black">
                        From Last Month
                      </div>
                    </>
                  );
                }
                const tokens = stat.deltaText.trim().split(/\s+/);
                if (tokens.length > 1) {
                  const isArrow = tokens[0] === "↑" || tokens[0] === "↓";
                  const top = isArrow ? tokens.slice(0, 2).join(" ") : tokens[0];
                  const bottom = isArrow ? tokens.slice(2).join(" ") : tokens.slice(1).join(" ");
                  return (
                    <>
                      <div className="text-[10px] leading-[12px] font-bold">{top}</div>
                      {bottom && (
                        <div className="text-[10px] leading-[12px] text-gray-500 dark:!text-black">
                          {bottom}
                        </div>
                      )}
                    </>
                  );
                }
                return <div className="text-[10px] leading-[12px] font-bold">{stat.deltaText}</div>;
              })()}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default DashboardStatsCards;

