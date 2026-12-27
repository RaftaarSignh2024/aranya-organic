export interface PolicySection {
  heading: string;
  body: string;
}

export interface ReturnPolicyData {
  title: string;
  lastUpdated: string;
  summary: string;
  sections: PolicySection[];
}

export const DEFAULT_RETURN_POLICY: ReturnPolicyData = {
  title: "Return & Refund Policy",
  lastUpdated: "December 2026",
  summary:
    "Every Aranya Organics jar is lab-tested and packed with care. If your order arrives damaged, leaking, or incorrect, we offer a hassle-free 7-day replacement or full refund.",
  sections: [
    {
      heading: "1. Eligibility for Returns",
      body: "You may request a return or replacement within 7 days of delivery if you receive a damaged glass jar, broken seal, leaked honey/ghee, expired batch, or an incorrect product.",
    },
    {
      heading: "2. Non-Returnable Items",
      body: "Because our products are certified organic consumable foods (A2 Bilona Ghee, Turmeric Ghee, Loose-Leaf Teas, and Raw Honey), opened or partially consumed jars cannot be returned unless there is a verified quality or transit issue.",
    },
    {
      heading: "3. Refund Process & Timeline",
      body: "Once your return request is approved by our quality team, refunds are initiated within 24–48 hours. Prepaid orders (UPI, Card, NetBanking) are refunded to the original payment method in 5–7 business days; COD orders are refunded via UPI or bank transfer.",
    },
    {
      heading: "4. How to Raise a Return Request",
      body: "Sign in to your Aranya Organics Account (/account), open Orders & Tracking, and click 'Request Return' on the delivered order, or email care@aranyaorganics.in with your Order Number and a photo of the package.",
    },
  ],
};
