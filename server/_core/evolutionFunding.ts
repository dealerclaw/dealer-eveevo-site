import { ENV } from "./env";

interface PastAddress {
  houseNameNumber: string;
  street: string;
  town: string;
  postcode: string;
  years: number;
  months: number;
}

interface FinanceCheckRequest {
  title: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string; // Format: DD/MM/YYYY
  email: string;
  mobileNumber: string;
  accommodationType: string;
  timeAtProperty: { years: number; months: number };
  address: string;
  houseNameNumber?: string;
  street?: string;
  town?: string;
  postcode: string;
  previousAddress?: PastAddress;
  licenceType: string;
  maritalStatus: string;
  employmentStatus: string;
  areaOfEmployment: string;
  annualGrossIncome: number;
  employerName: string;
  employerTownCity: string;
  timeAtEmployer: { years: number; months: number };
  affordabilityConfirmed: boolean;
  vehiclePrice?: number;
  deposit?: number;
  term?: number;
}

interface FinanceCheckResponse {
  success: boolean;
  /**
   * Why a check didn't finish. "unavailable": our side or Evolution's failed (login, network, server),
   * so the customer should simply try again; "details": Evolution couldn't use the details given;
   * "nomatch": the credit agency found no match. None of these is a credit decision.
   */
  failure?: "unavailable" | "details" | "nomatch";
  /** Position on the app's 0–100 credit dial (from Evolution's outcome). */
  creditScore?: number;
  /** Evolution Funding's outcome code: 1 best … 5, 0 needs more details, -1 no match. */
  outcome?: number;
  band?: string;
  preApproved?: boolean;
  preApprovedAmount?: number;
  maxLoanAmount?: number;
  validUntil?: string;
  message?: string;
  applicationReference?: string;
  applicationUrl?: string;
}

/**
 * Submit a finance credit check to Evolution Funding
 * Uses the /mccs endpoint for full credit check
 */
export async function submitFinanceCheck(
  data: FinanceCheckRequest
): Promise<FinanceCheckResponse> {
  // Same soft check as the EVEEVO app (finance_check/screens/final_form_screen.dart):
  // POST /mccs with the applicant and address, then /mccs_additional when the outcome is 0.
  const baseUrl = (ENV.EVOLUTION_FUNDING_API_URL || "https://www.evolutionfunding.com/api/v3").replace(/\/$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (ENV.EVOLUTION_FUNDING_API_ID && ENV.EVOLUTION_FUNDING_API_PASSWORD) {
    headers.id = ENV.EVOLUTION_FUNDING_API_ID;
    headers.password = ENV.EVOLUTION_FUNDING_API_PASSWORD;
  }
  const post = async (path: string, body: Record<string, unknown>) => {
    const res = await fetch(`${baseUrl}/${path}`, { method: "POST", headers, body: JSON.stringify(body) });
    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    if (!res.ok || !json) throw new Error(`Finance check failed (${res.status})`);
    return json;
  };

  const parts = splitAddress(data);
  const body: Record<string, unknown> = {
    email: data.email,
    mobtel: data.mobileNumber,
    forename: data.firstName,
    surname: data.lastName,
    dob: data.dateOfBirth,
    add1_no_name: parts.houseNameNumber,
    add1_street: parts.street,
    add1_town: parts.town,
    add1_postcode: data.postcode,
    add1_years: String(data.timeAtProperty.years),
    add1_months: String(data.timeAtProperty.months),
  };
  if (data.timeAtProperty.years < 3 && data.previousAddress) {
    const p = data.previousAddress;
    Object.assign(body, {
      add2_no_name: p.houseNameNumber, add2_street: p.street, add2_town: p.town, add2_postcode: p.postcode,
      add2_years: String(p.years), add2_months: String(p.months),
    });
  }

  try {
    const first = await post("mccs", body);
    if (first.error === true || !first.success || !first.data) {
      const why = String(first.message || "");
      // Evolution's own errors (e.g. "Failed to Authenticate", "Required parameter missing") are for us, not the customer.
      console.error("Evolution Funding mccs refused:", first.code ?? "", why);
      if (/authenticat|unauthori[sz]ed|permission|credential/i.test(why) || Number(first.code) === 2) {
        return unavailable();
      }
      return { success: false, failure: "details", message: "We couldn't use some of the details you entered. Please check them, especially your date of birth and address, and try again." };
    }
    let outcome = Number(first.data.outcome ?? -1);
    if (outcome === 0 && first.data.quote_id != null) {
      const extra = await post("mccs_additional", {
        quote_id: String(first.data.quote_id),
        employment_status: employmentStatusNumber(data.employmentStatus),
        driving_license: drivingLicenceNumber(data.licenceType),
        net_monthly: data.annualGrossIncome, // as the app sends it
        payslips: "1",
      });
      if (extra.error === true || !extra.success) {
        console.error("Evolution Funding mccs_additional refused:", extra.code ?? "", extra.message ?? "");
        return unavailable();
      }
      outcome = Number(extra.data?.outcome ?? outcome);
    }
    if (outcome < 0) {
      return { success: false, failure: "nomatch", outcome, message: "The credit agency couldn't find a match for these details. Please check your name, date of birth and address are exactly as on your bank records, and try again." };
    }
    const dial = dialFromOutcome(outcome);
    const preApproved = dial >= 67;
    return {
      success: true,
      outcome,
      creditScore: dial,
      band: bandFromDial(dial),
      preApproved,
      validUntil: preApproved ? new Date(Date.now() + 30 * 864e5).toISOString().split("T")[0] : undefined,
      message: messageFromDial(dial),
      applicationReference: first.data.quote_id != null ? String(first.data.quote_id) : undefined,
      applicationUrl: first.data.application_url || undefined,
    };
  } catch (error) {
    console.error("Evolution Funding API error:", error instanceof Error ? error.message : error);
    return unavailable();
  }
}

/** Our finance partner couldn't be reached or refused our login: not the customer's fault, nothing was decided. */
function unavailable(): FinanceCheckResponse {
  return {
    success: false,
    failure: "unavailable",
    message: "Our finance check is temporarily unavailable. Nothing has been decided and your credit score isn't affected. Please try again shortly.",
  };
}

/** Address parts for Evolution: from the form's fields, or split from the one-line address. */
function splitAddress(d: FinanceCheckRequest) {
  if (d.houseNameNumber || d.street || d.town) {
    return { houseNameNumber: d.houseNameNumber ?? "", street: d.street ?? "", town: d.town ?? "" };
  }
  const bits = d.address.split(",").map((x) => x.trim()).filter(Boolean).filter((x) => x.replace(/\s/g, "").toUpperCase() !== d.postcode.replace(/\s/g, "").toUpperCase());
  const first = bits[0] ?? "";
  const m = first.match(/^(\d+[A-Za-z]?)\s+(.*)$/);
  if (m) return { houseNameNumber: m[1], street: m[2], town: bits[bits.length - 1] ?? "" };
  return { houseNameNumber: first, street: bits[1] ?? "", town: bits[bits.length - 1] ?? "" };
}

/** The app's mappings (final_form_screen.dart). */
export function employmentStatusNumber(status: string): number {
  switch (status.toLowerCase()) {
    case "employed": case "full-time": case "part-time": return 1;
    case "self employed": case "self-employed": return 2;
    case "retired": case "non-working": case "unemployed": case "student": return 3;
    default: return 0;
  }
}
export function drivingLicenceNumber(licence: string): number {
  switch (licence.toLowerCase()) {
    case "full uk": return 1;
    case "eu": return 2;
    case "provisional uk": case "provisional": return 3;
    case "international": return 4;
    case "none": return 5;
    default: return 0;
  }
}

/** credit_score_find_car_screen.dart updateScore(): outcome → needle position. */
export function dialFromOutcome(outcome: number): number {
  return ({ [-1]: 8, 0: 10, 1: 91, 2: 75, 3: 58, 4: 40, 5: 24 } as Record<number, number>)[outcome] ?? 10;
}
export function bandFromDial(v: number): string {
  return v >= 83 ? "Excellent" : v >= 67 ? "Very good" : v >= 49 ? "Good" : v >= 32.6 ? "Fair" : v >= 16.8 ? "Poor" : "Very poor";
}
export function messageFromDial(v: number): string {
  if (v >= 83) return "You have an excellent credit score and have been pre-approved for car finance. This offer is valid for 30 days.";
  if (v >= 67) return "You have a very good credit score and have been pre-approved for car finance. This offer is valid for 30 days.";
  if (v >= 49) return "You have a good credit score. You may be eligible for car finance, subject to further checks.";
  if (v >= 32.6) return "You have a fair credit score. Finance approval is possible but may require additional information or guarantees.";
  if (v >= 16.8) return "You have a poor credit score. Improving your credit could increase your chances of getting car finance.";
  return "Your credit score is very poor. Unfortunately, you are not currently eligible for car finance. Consider taking steps to improve your credit before applying again.";
}

/**
 * Get finance quote (PCP/HP) without credit check
 */
export async function getFinanceQuote(params: {
  vehiclePrice: number;
  deposit: number;
  term: number; // months
  type: "pcp" | "hp";
  mileage?: number; // for PCP
}) {
  const baseUrl = ENV.EVOLUTION_FUNDING_API_URL;
  const apiId = ENV.EVOLUTION_FUNDING_API_ID;
  const apiPassword = ENV.EVOLUTION_FUNDING_API_PASSWORD;

  if (!baseUrl || !apiId || !apiPassword) {
    throw new Error("Evolution Funding API credentials not configured");
  }

  const endpoint = params.type === "pcp" ? "pcp" : "hp_nf";

  const requestBody = {
    vehicle_price: params.vehiclePrice,
    deposit: params.deposit,
    term: params.term,
    ...(params.type === "pcp" && params.mileage
      ? { annual_mileage: params.mileage }
      : {}),
  };

  try {
    const response = await fetch(`${baseUrl}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        id: apiId,
        password: apiPassword,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`Finance quote failed: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Evolution Funding quote error:", error);
    throw error;
  }
}
