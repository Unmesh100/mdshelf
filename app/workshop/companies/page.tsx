import type { Metadata } from "next";
import { PageHead } from "@/components/lab/PageHead";
import { CompanyBrief } from "@/components/workshop/CompanyBrief";
import { ANY_TRADE, GROUNDS, TRADES } from "@/lib/workshop/companies";

export const metadata: Metadata = {
  title: "Company briefs in the Workshop",
  description: "Name a company you are about to talk to and see what its engineers write about, sorted by subject, beside the chapters, lessons and rounds that cover the same ground.",
};

export default function CompaniesPage() {
  return (
    <>
      <PageHead title="Company briefs">
        Talking to a company soon? Give its name. The desk finds what its engineers have written, sorts it by subject, and sets each subject beside the pages here that cover the same ground.
      </PageHead>
      <CompanyBrief grounds={GROUNDS} trades={TRADES} anyTrade={ANY_TRADE} />
    </>
  );
}
