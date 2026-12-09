import * as React from "react";
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { formatDate } from "@/lib/utils";
import type { PaymentItemDTO, ProjectStatus } from "@/types";

export interface InvoiceDocumentProps {
  invoiceNumber: string;
  issuedAt: string;
  freelancer: {
    name: string;
    email: string;
    roleTitle: string;
  };
  client: {
    name: string;
    company: string;
    email: string;
    phone: string;
  };
  project: {
    title: string;
    description: string;
    status: ProjectStatus;
    startDate: string;
    deadline: string;
    agreedAmount: number;
  };
  payments: PaymentItemDTO[];
  totals: {
    paidAmount: number;
    outstandingAmount: number;
    overpaidAmount: number;
  };
}

/** Built-in Helvetica in PDF readers cannot render U+20B9; format with explicit INR prefix. */
function formatPdfInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
  return `INR ${formatted}`;
}

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#121412",
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 2,
    borderBottomColor: "#121412",
    paddingBottom: 16,
    marginBottom: 20,
  },
  brandTitle: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 9,
    color: "#5A5F56",
    marginTop: 3,
  },
  invoiceMetaRight: {
    alignItems: "flex-end",
  },
  invoiceLabel: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#E8431A",
    letterSpacing: 1,
  },
  metaText: {
    fontSize: 9,
    color: "#5A5F56",
    marginTop: 3,
  },
  partyGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 24,
    marginBottom: 20,
  },
  partyBox: {
    flex: 1,
    padding: 12,
    backgroundColor: "#F8F8F5",
    borderWidth: 1,
    borderColor: "#CBCEC5",
    borderRadius: 4,
  },
  eyebrow: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#5A5F56",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  partyName: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    marginBottom: 2,
  },
  partyDetail: {
    fontSize: 9,
    color: "#3E433B",
    lineHeight: 1.4,
  },
  projectSection: {
    marginBottom: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: "#CBCEC5",
    borderRadius: 4,
  },
  projectTitle: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  projectDesc: {
    fontSize: 9,
    color: "#3E433B",
    lineHeight: 1.4,
    marginBottom: 6,
  },
  projectDates: {
    fontSize: 8.5,
    color: "#5A5F56",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  kpiCard: {
    flex: 1,
    padding: 10,
    borderWidth: 1,
    borderColor: "#CBCEC5",
    borderRadius: 4,
    backgroundColor: "#F8F8F5",
  },
  kpiValue: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
  },
  kpiGreen: {
    color: "#1F6B45",
  },
  kpiRed: {
    color: "#B72E0C",
  },
  tableTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    marginBottom: 8,
  },
  table: {
    borderWidth: 1,
    borderColor: "#CBCEC5",
    borderRadius: 4,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#ECEDE8",
    borderBottomWidth: 1,
    borderBottomColor: "#CBCEC5",
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E3E5DE",
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  tableHeaderText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    color: "#5A5F56",
  },
  colDate: { width: "16%" },
  colType: { width: "14%" },
  colMethod: { width: "18%" },
  colNote: { width: "32%" },
  colAmount: { width: "20%", textAlign: "right" },
  cellText: {
    fontSize: 9,
    color: "#121412",
  },
  emptyRow: {
    padding: 14,
    textAlign: "center",
    fontSize: 9,
    color: "#5A5F56",
  },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: "#CBCEC5",
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.5,
    color: "#5A5F56",
  },
});

export function buildInvoiceDocument(props: InvoiceDocumentProps) {
  const { invoiceNumber, issuedAt, freelancer, client, project, payments, totals } =
    props;

  const balanceLabel =
    totals.overpaidAmount > 0
      ? "Overpaid Balance"
      : project.status === "Cancelled"
        ? "Cancelled"
        : "Outstanding Due";

  const balanceDisplay =
    totals.overpaidAmount > 0
      ? `+${formatPdfInr(totals.overpaidAmount)}`
      : project.status === "Cancelled"
        ? formatPdfInr(0)
        : formatPdfInr(totals.outstandingAmount);

  return (
    <Document
      title={`Invoice ${invoiceNumber} - ${project.title}`}
      author={freelancer.name}
    >
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brandTitle}>FreelanceFlow</Text>
            <Text style={styles.brandSubtitle}>
              Project Statement &amp; Payment Invoice
            </Text>
          </View>
          <View style={styles.invoiceMetaRight}>
            <Text style={styles.invoiceLabel}>INVOICE</Text>
            <Text style={styles.metaText}>Invoice #: {invoiceNumber}</Text>
            <Text style={styles.metaText}>
              Issued: {formatDate(issuedAt)}
            </Text>
            <Text style={styles.metaText}>Project Status: {project.status}</Text>
          </View>
        </View>

        {/* Billed By / Billed To */}
        <View style={styles.partyGrid}>
          <View style={styles.partyBox}>
            <Text style={styles.eyebrow}>From</Text>
            <Text style={styles.partyName}>{freelancer.name}</Text>
            <Text style={styles.partyDetail}>{freelancer.roleTitle}</Text>
            <Text style={styles.partyDetail}>{freelancer.email}</Text>
          </View>

          <View style={styles.partyBox}>
            <Text style={styles.eyebrow}>Bill To</Text>
            <Text style={styles.partyName}>
              {client.company ? `${client.name} (${client.company})` : client.name}
            </Text>
            {client.email ? (
              <Text style={styles.partyDetail}>{client.email}</Text>
            ) : null}
            {client.phone ? (
              <Text style={styles.partyDetail}>{client.phone}</Text>
            ) : null}
          </View>
        </View>

        {/* Project Details */}
        <View style={styles.projectSection}>
          <Text style={styles.eyebrow}>Engagement Scope</Text>
          <Text style={styles.projectTitle}>{project.title}</Text>
          {project.description ? (
            <Text style={styles.projectDesc}>{project.description}</Text>
          ) : null}
          <Text style={styles.projectDates}>
            Start: {formatDate(project.startDate)}  |  Target Deadline:{" "}
            {formatDate(project.deadline)}
          </Text>
        </View>

        {/* Financial KPIs */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.eyebrow}>Agreed Fee</Text>
            <Text style={styles.kpiValue}>
              {formatPdfInr(project.agreedAmount)}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.eyebrow}>Total Paid</Text>
            <Text style={[styles.kpiValue, styles.kpiGreen]}>
              {formatPdfInr(totals.paidAmount)}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.eyebrow}>{balanceLabel}</Text>
            <Text
              style={[
                styles.kpiValue,
                totals.outstandingAmount > 0 || totals.overpaidAmount > 0
                  ? styles.kpiRed
                  : styles.kpiGreen,
              ]}
            >
              {balanceDisplay}
            </Text>
          </View>
        </View>

        {/* Recorded Payments Table */}
        <Text style={styles.tableTitle}>
          Payment History ({payments.length})
        </Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colDate]}>Date</Text>
            <Text style={[styles.tableHeaderText, styles.colType]}>Type</Text>
            <Text style={[styles.tableHeaderText, styles.colMethod]}>
              Method
            </Text>
            <Text style={[styles.tableHeaderText, styles.colNote]}>Note</Text>
            <Text style={[styles.tableHeaderText, styles.colAmount]}>
              Amount
            </Text>
          </View>

          {payments.length === 0 ? (
            <Text style={styles.emptyRow}>
              No payments have been recorded against this engagement yet.
            </Text>
          ) : (
            payments.map((p) => (
              <View key={p.id} style={styles.tableRow}>
                <Text style={[styles.cellText, styles.colDate]}>
                  {formatDate(p.date)}
                </Text>
                <Text style={[styles.cellText, styles.colType]}>
                  {p.type.toUpperCase()}
                </Text>
                <Text style={[styles.cellText, styles.colMethod]}>
                  {p.method}
                </Text>
                <Text style={[styles.cellText, styles.colNote]}>
                  {p.note || "-"}
                </Text>
                <Text style={[styles.cellText, styles.colAmount]}>
                  {formatPdfInr(p.amount)}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text>
            Generated for {freelancer.name} via FreelanceFlow
          </Text>
          <Text>
            Balance status:{" "}
            {totals.outstandingAmount === 0 && totals.overpaidAmount === 0
              ? "Settled"
              : balanceDisplay}
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdfBuffer(
  props: InvoiceDocumentProps
): Promise<Buffer> {
  return renderToBuffer(buildInvoiceDocument(props));
}
