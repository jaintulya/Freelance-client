import { config } from "dotenv";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../lib/db";
import { recomputeProjectProgress } from "../lib/task-helpers";
import { Activity } from "../models/Activity";
import { User } from "../models/User";
import { Client } from "../models/Client";
import { Deliverable } from "../models/Deliverable";
import { Project } from "../models/Project";
import { Task } from "../models/Task";
import { Payment } from "../models/Payment";

config({ path: path.resolve(process.cwd(), ".env.local") });

function daysFromNow(offsetDays: number): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

async function main() {
  await connectDB();

  const demoEmail = "riya@freelanceflow.dev";
  const passwordHash = await bcrypt.hash("Freelance123!", 12);

  const user = await User.findOneAndUpdate(
    { email: demoEmail },
    {
      name: "Riya Shah",
      email: demoEmail,
      passwordHash,
      roleTitle: "Freelance developer",
      authProviders: ["credentials"],
      emailVerified: true,
      onboardingCompleted: true,
      studioName: "Riya Shah Studio",
      services: [
        "Next.js & React",
        "UI/UX & Product Design",
        "Design Systems",
        "Web App Development",
      ],
      experienceLevel: "Mid-Senior (3–6 yrs)",
      preferredCurrency: "INR",
      typicalProjectRate: "₹75,000 – ₹2,50,000 / project",
      bio: "Independent product engineer partnering with founders on design systems, customer portals, and revenue-ready web apps.",
    },
    { upsert: true, new: true }
  );

  // Clean existing seed records for this demo user so re-running is idempotent
  await Promise.all([
    Activity.deleteMany({ userId: user._id }),
    Payment.deleteMany({ userId: user._id }),
    Deliverable.deleteMany({ userId: user._id }),
    Task.deleteMany({ userId: user._id }),
    Project.deleteMany({ userId: user._id }),
    Client.deleteMany({ userId: user._id }),
  ]);

  const clients = await Client.insertMany([
    {
      userId: user._id,
      name: "Ananya Verma",
      email: "ananya@northwindcafe.in",
      phone: "+91 98204 51290",
      company: "Northwind Café",
      notes:
        "Specialty bakery & coffee roastery. Prefers concise WhatsApp/email milestone recaps on Fridays.",
    },
    {
      userId: user._id,
      name: "Kabir Menon",
      email: "kabir@kalpastudio.design",
      phone: "+91 99100 77321",
      company: "Kalpa Studio",
      notes:
        "Architecture & brand identity house. Strict typography reviews; pays via NEFT within 5 days of milestone approval.",
    },
    {
      userId: user._id,
      name: "Dr. Meera Iyer",
      email: "meera@saraswatiacademy.edu.in",
      phone: "+91 98450 22914",
      company: "Saraswati Academy",
      notes:
        "Requires formal GST-ready reference notes on every milestone payment entry.",
    },
    {
      userId: user._id,
      name: "Siddharth Mehta",
      email: "siddharth@mehtajewels.com",
      phone: "+91 98220 11874",
      company: "Mehta & Sons Jewellers",
      notes:
        "Heritage catalogue storefront. All initial phase deliverables signed off cleanly.",
    },
    {
      userId: user._id,
      name: "Rohan Kapoor",
      email: "rohan@orbitfitness.in",
      phone: "+91 98112 34098",
      company: "Orbit Fitness Collective",
      notes:
        "Boutique strength & recovery clubs across Pune and Bengaluru. Onboarding app paused awaiting trainer photos.",
    },
  ]);

  const [northwind, kalpa, saraswati, mehta, orbit] = clients;

  const projects = await Project.insertMany([
    {
      userId: user._id,
      clientId: northwind._id,
      title: "Menu microsite & pre-order flow",
      description:
        "Seasonal tasting menu microsite with table pre-order inquiry and mobile menu PDF download.",
      budget: 120000,
      agreedAmount: 125000,
      startDate: daysFromNow(-42),
      deadline: daysFromNow(-2),
      status: "In Progress",
      priority: "Urgent",
      progress: 0,
    },
    {
      userId: user._id,
      clientId: northwind._id,
      title: "Roastery subscription & coffee club",
      description:
        "Recurring whole-bean roast tasting portal with customer preference quiz and dispatch reminders.",
      budget: 90000,
      agreedAmount: 95000,
      startDate: daysFromNow(-110),
      deadline: daysFromNow(-48),
      status: "Completed",
      priority: "Medium",
      progress: 100,
    },
    {
      userId: user._id,
      clientId: kalpa._id,
      title: "Brand website & case-study CMS",
      description:
        "Editorial studio showcase built on Next.js with custom case study layouts.",
      budget: 185000,
      agreedAmount: 185000,
      startDate: daysFromNow(-28),
      deadline: daysFromNow(3),
      status: "In Progress",
      priority: "High",
      progress: 0,
    },
    {
      userId: user._id,
      clientId: kalpa._id,
      title: "Interactive monograph micro-archive",
      description:
        "Lightweight archival index of Kalpa Studio print monographs with keyboard filter navigation.",
      budget: 75000,
      agreedAmount: 75000,
      startDate: daysFromNow(-135),
      deadline: daysFromNow(-92),
      status: "Completed",
      priority: "Low",
      progress: 100,
    },
    {
      userId: user._id,
      clientId: saraswati._id,
      title: "Admissions portal & admin panel",
      description:
        "Student application workflow, document review queue, and counselor dashboard.",
      budget: 240000,
      agreedAmount: 240000,
      startDate: daysFromNow(-18),
      deadline: daysFromNow(14),
      status: "In Progress",
      priority: "Urgent",
      progress: 0,
    },
    {
      userId: user._id,
      clientId: saraswati._id,
      title: "Annual prospectus landing page",
      description:
        "Fast static prospectus site for the 2027 academic intake.",
      budget: 60000,
      agreedAmount: 60000,
      startDate: daysFromNow(4),
      deadline: daysFromNow(32),
      status: "Planning",
      priority: "Medium",
      progress: 0,
    },
    {
      userId: user._id,
      clientId: mehta._id,
      title: "Catalogue app & showroom lookbook",
      description:
        "High-resolution jewelry lookbook with appointment booking and SKU inquiry.",
      budget: 165000,
      agreedAmount: 165000,
      startDate: daysFromNow(-75),
      deadline: daysFromNow(-15),
      status: "Completed",
      priority: "Medium",
      progress: 100,
    },
    {
      userId: user._id,
      clientId: mehta._id,
      title: "Bridal appointment & repair tracker",
      description:
        "Scoped internal showroom bench tracker; client deferred rollout to next fiscal quarter.",
      budget: 80000,
      agreedAmount: 80000,
      startDate: daysFromNow(-55),
      deadline: daysFromNow(-30),
      status: "Cancelled",
      priority: "Low",
      progress: 0,
    },
    {
      userId: user._id,
      clientId: orbit._id,
      title: "Orbit Fitness member onboarding app",
      description:
        "Member assessment questionnaire, PT scheduling calendar, and recovery pass flow.",
      budget: 150000,
      agreedAmount: 150000,
      startDate: daysFromNow(-21),
      deadline: daysFromNow(19),
      status: "On Hold",
      priority: "High",
      progress: 0,
    },
    {
      userId: user._id,
      clientId: orbit._id,
      title: "Launch waitlist & trainer directory",
      description:
        "Pre-launch landing page for the Indiranagar studio with trainer bios and early-bird capture.",
      budget: 65000,
      agreedAmount: 70000,
      startDate: daysFromNow(-12),
      deadline: daysFromNow(6),
      status: "In Progress",
      priority: "High",
      progress: 0,
    },
  ]);

  const [
    pNorthwind,
    pNorthwindLoyalty,
    pKalpa,
    pKalpaArchive,
    pSaraswatiPortal,
    pSaraswatiProspectus,
    pMehta,
    pMehtaRepair,
    pOrbit,
    pOrbitLanding,
  ] = projects;

  const tasks = await Task.insertMany([
    // Northwind Café
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "Information architecture & menu taxonomy",
      description: "Finalized seasonal roast and bakery category structure.",
      type: "milestone",
      deadline: daysFromNow(-30),
      priority: "High",
      status: "Completed",
      completedAt: daysFromNow(-31),
      order: 0,
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "Responsive tasting menu & allergen badges",
      description: "Built mobile-first grid with filterable dietary pills.",
      type: "task",
      deadline: daysFromNow(-15),
      priority: "Medium",
      status: "Completed",
      completedAt: daysFromNow(-16),
      order: 1,
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "Pre-order inquiry form & confirmation email",
      description: "Testing edge cases for bulk pastry pre-orders.",
      type: "task",
      deadline: daysFromNow(-1), // Overdue
      priority: "High",
      status: "In Progress",
      completedAt: null,
      order: 0,
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "Final menu files",
      description: "Export print-ready PDF menu and deploy production domain.",
      type: "milestone",
      deadline: daysFromNow(-2), // Overdue
      priority: "Urgent",
      status: "To Do",
      completedAt: null,
      order: 0,
    },

    // Kalpa Studio
    {
      userId: user._id,
      projectId: pKalpa._id,
      title: "Editorial grid & Bricolage typography system",
      description: "Approved type scale and light/dark mineral contrast tokens.",
      type: "milestone",
      deadline: daysFromNow(-14),
      priority: "High",
      status: "Completed",
      completedAt: daysFromNow(-15),
      order: 0,
    },
    {
      userId: user._id,
      projectId: pKalpa._id,
      title: "Homepage handoff, version 2",
      description: "Refine hero spacing and add interactive project filter.",
      type: "milestone",
      deadline: daysFromNow(3),
      priority: "High",
      status: "In Progress",
      completedAt: null,
      order: 0,
    },
    {
      userId: user._id,
      projectId: pKalpa._id,
      title: "Case-study image optimization & lazy loading",
      description: "Compress architectural photography into AVIF/WebP.",
      type: "task",
      deadline: daysFromNow(6),
      priority: "Medium",
      status: "To Do",
      completedAt: null,
      order: 0,
    },

    // Saraswati Admissions Portal
    {
      userId: user._id,
      projectId: pSaraswatiPortal._id,
      title: "Student application schema & validation",
      description: "Zod schemas for applicant bio, marksheets, and guardian info.",
      type: "milestone",
      deadline: daysFromNow(-6),
      priority: "High",
      status: "Completed",
      completedAt: daysFromNow(-7),
      order: 0,
    },
    {
      userId: user._id,
      projectId: pSaraswatiPortal._id,
      title: "Milestone 2: admin panel",
      description: "Counselor triage queue, status filters, and CSV export.",
      type: "milestone",
      deadline: daysFromNow(4),
      priority: "Urgent",
      status: "In Progress",
      completedAt: null,
      order: 0,
    },
    {
      userId: user._id,
      projectId: pSaraswatiPortal._id,
      title: "Document upload verification states",
      description: "Add inline status badges for verified vs pending transcripts.",
      type: "task",
      deadline: daysFromNow(10),
      priority: "Medium",
      status: "To Do",
      completedAt: null,
      order: 0,
    },

    // Saraswati Prospectus
    {
      userId: user._id,
      projectId: pSaraswatiProspectus._id,
      title: "Syllabus highlights & faculty brief collection",
      description: "Kickoff content workshop with admissions director.",
      type: "milestone",
      deadline: daysFromNow(9),
      priority: "Medium",
      status: "To Do",
      completedAt: null,
      order: 0,
    },

    // Mehta & Sons (Completed)
    {
      userId: user._id,
      projectId: pMehta._id,
      title: "UAT build for client testing",
      description: "Completed showroom walk-through and SKU inquiry test.",
      type: "milestone",
      deadline: daysFromNow(-22),
      priority: "Medium",
      status: "Completed",
      completedAt: daysFromNow(-23),
      order: 0,
    },
    {
      userId: user._id,
      projectId: pMehta._id,
      title: "Production deployment & training guide",
      description: "Delivered handoff Loom and verified domain SSL.",
      type: "milestone",
      deadline: daysFromNow(-15),
      priority: "High",
      status: "Completed",
      completedAt: daysFromNow(-16),
      order: 1,
    },

    // Northwind Loyalty (Completed)
    {
      userId: user._id,
      projectId: pNorthwindLoyalty._id,
      title: "Roast preference onboarding quiz",
      description: "Three-step flavor profile selector with instant grind recommendations.",
      type: "milestone",
      deadline: daysFromNow(-60),
      priority: "High",
      status: "Completed",
      completedAt: daysFromNow(-62),
      order: 0,
    },
    {
      userId: user._id,
      projectId: pNorthwindLoyalty._id,
      title: "Club billing webhook sync",
      description: "Automated dispatch reminders two days ahead of monthly roast.",
      type: "task",
      deadline: daysFromNow(-50),
      priority: "Medium",
      status: "Completed",
      completedAt: daysFromNow(-51),
      order: 1,
    },

    // Kalpa Archive (Completed)
    {
      userId: user._id,
      projectId: pKalpaArchive._id,
      title: "Monograph grid & keyboard index",
      description: "Arrow-key navigable architectural publication archive.",
      type: "milestone",
      deadline: daysFromNow(-95),
      priority: "Low",
      status: "Completed",
      completedAt: daysFromNow(-96),
      order: 0,
    },

    // Mehta Cancelled project
    {
      userId: user._id,
      projectId: pMehtaRepair._id,
      title: "Initial bench intake wireframes",
      description: "Archived preliminary ticket lookup specification prior to deferral.",
      type: "task",
      deadline: daysFromNow(-35),
      priority: "Low",
      status: "Completed",
      completedAt: daysFromNow(-36),
      order: 0,
    },

    // Orbit Member Onboarding (On Hold)
    {
      userId: user._id,
      projectId: pOrbit._id,
      title: "Coach assessment wireframe approval",
      description: "Waiting on updated trainer brief & mobility scoring matrix.",
      type: "milestone",
      deadline: daysFromNow(8),
      priority: "Medium",
      status: "To Do",
      completedAt: null,
      order: 0,
    },

    // Orbit Launch Waitlist (In Progress)
    {
      userId: user._id,
      projectId: pOrbitLanding._id,
      title: "Hero manifesto & waitlist form",
      description: "Responsive sign-up form with validation and instant confirmation.",
      type: "milestone",
      deadline: daysFromNow(-1),
      priority: "High",
      status: "Completed",
      completedAt: daysFromNow(-2),
      order: 0,
    },
    {
      userId: user._id,
      projectId: pOrbitLanding._id,
      title: "Indiranagar trainer bio cards & schedule",
      description: "Publish 6 coach profiles and specialty filters ahead of open house.",
      type: "task",
      deadline: daysFromNow(1),
      priority: "High",
      status: "In Progress",
      completedAt: null,
      order: 0,
    },
  ]);

  await Promise.all(
    projects.map((p) => recomputeProjectProgress(user._id, p._id))
  );

  const payments = await Payment.insertMany([
    {
      userId: user._id,
      projectId: pNorthwind._id,
      clientId: northwind._id,
      amount: 50000,
      type: "advance",
      date: daysFromNow(-40),
      method: "UPI",
      note: "40% kickoff advance",
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      clientId: northwind._id,
      amount: 30000,
      type: "milestone",
      date: daysFromNow(-19),
      method: "Bank Transfer",
      note: "Design sign-off milestone (₹45,000 remaining final balance)",
    },
    {
      userId: user._id,
      projectId: pKalpa._id,
      clientId: kalpa._id,
      amount: 95000,
      type: "advance",
      date: daysFromNow(-26),
      method: "Bank Transfer",
      note: "Phase 1 NEFT deposit",
    },
    {
      userId: user._id,
      projectId: pKalpa._id,
      clientId: kalpa._id,
      amount: 5000,
      type: "other",
      date: daysFromNow(-2),
      method: "UPI",
      note: "Webfont license & staging domain reimbursement",
    },
    {
      userId: user._id,
      projectId: pSaraswatiPortal._id,
      clientId: saraswati._id,
      amount: 120000,
      type: "advance",
      date: daysFromNow(-16),
      method: "Bank Transfer",
      note: "50% institutional advance — Ref INV-SA-01",
    },
    {
      userId: user._id,
      projectId: pMehta._id,
      clientId: mehta._id,
      amount: 82500,
      type: "advance",
      date: daysFromNow(-72),
      method: "Bank Transfer",
      note: "Kickoff advance",
    },
    {
      userId: user._id,
      projectId: pMehta._id,
      clientId: mehta._id,
      amount: 82500,
      type: "final",
      date: daysFromNow(-14),
      method: "Bank Transfer",
      note: "Final launch settlement",
    },
    {
      userId: user._id,
      projectId: pNorthwindLoyalty._id,
      clientId: northwind._id,
      amount: 45000,
      type: "advance",
      date: daysFromNow(-102),
      method: "UPI",
      note: "Coffee club kickoff advance",
    },
    {
      userId: user._id,
      projectId: pNorthwindLoyalty._id,
      clientId: northwind._id,
      amount: 50000,
      type: "final",
      date: daysFromNow(-47),
      method: "Bank Transfer",
      note: "Coffee club final milestone sign-off",
    },
    {
      userId: user._id,
      projectId: pKalpaArchive._id,
      clientId: kalpa._id,
      amount: 75000,
      type: "final",
      date: daysFromNow(-91),
      method: "Wire / SWIFT",
      note: "Full single-milestone monograph invoice settled",
    },
    {
      userId: user._id,
      projectId: pOrbitLanding._id,
      clientId: orbit._id,
      amount: 35000,
      type: "advance",
      date: daysFromNow(-1),
      method: "UPI",
      note: "50% studio waitlist kickoff deposit",
    },
  ]);

  const deliverables = await Deliverable.insertMany([
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "Information Architecture & Menu Taxonomy Deck",
      description:
        "Complete storefront sitemap, seasonal coffee roast filter logic, and category URL structure.",
      submissionDate: daysFromNow(-24),
      attachments: [
        {
          label: "Figma Wireframes",
          url: "https://figma.com/file/northwind-ia-v1",
        },
        {
          label: "Loom Walkthrough",
          url: "https://loom.com/share/northwind-taxonomy",
        },
      ],
      status: "Approved",
      statusHistory: [
        {
          status: "Pending",
          note: "Deliverable scoped after kickoff discovery session.",
          changedAt: daysFromNow(-28),
        },
        {
          status: "Submitted",
          note: "Sent Figma wireframe deck and walkthrough video.",
          changedAt: daysFromNow(-24),
        },
        {
          status: "Approved",
          note: "Ananya signed off on roast filters and storefront navigation.",
          changedAt: daysFromNow(-22),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "Responsive Checkout & Cart Drawer Prototype",
      description:
        "Interactive cart drawer with delivery window picker, gst breakup, and coupon code interactions.",
      submissionDate: daysFromNow(-5),
      attachments: [
        {
          label: "Staging Preview",
          url: "https://northwind-staging.vercel.app/checkout",
        },
        {
          label: "Figma Prototype v2",
          url: "https://figma.com/proto/northwind-checkout-v2",
        },
      ],
      status: "Revision Required",
      statusHistory: [
        {
          status: "Pending",
          note: "Scheduled for sprint 2.",
          changedAt: daysFromNow(-12),
        },
        {
          status: "Submitted",
          note: "Deployed mobile + desktop checkout preview for review.",
          changedAt: daysFromNow(-5),
        },
        {
          status: "Revision Required",
          note: "Client requested clearer store pickup vs courier fee breakdown on mobile.",
          changedAt: daysFromNow(-3),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "Razorpay Order Webhooks & Transactional Emails",
      description:
        "Verified payment signature handler, order status transitions, and branded HTML order receipts.",
      submissionDate: daysFromNow(-1),
      attachments: [
        {
          label: "GitHub PR #18",
          url: "https://github.com/riya-studio/northwind-web/pull/18",
        },
      ],
      status: "Submitted",
      statusHistory: [
        {
          status: "Pending",
          note: "Blocked until staging webhook secret provisioned.",
          changedAt: daysFromNow(-6),
        },
        {
          status: "Submitted",
          note: "Shared test mode payment receipts and webhook logs.",
          changedAt: daysFromNow(-1),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      title: "SEO OpenGraph Metadata & Launch Checklist",
      description:
        "Canonical URLs, structured product schema, robots rules, and pre-launch DNS cutover checklist.",
      submissionDate: null,
      attachments: [],
      status: "Pending",
      statusHistory: [
        {
          status: "Pending",
          note: "Queued for final pre-launch handoff week.",
          changedAt: daysFromNow(-2),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pKalpa._id,
      title: "Case-Study MDX Architecture & Masonry Grid",
      description:
        "Custom MDX frontmatter pipeline, image blur placeholders, and keyboard-accessible project switcher.",
      submissionDate: daysFromNow(-3),
      attachments: [
        {
          label: "Vercel Review Link",
          url: "https://kalpa-cms-preview.vercel.app/work",
        },
      ],
      status: "Submitted",
      statusHistory: [
        {
          status: "Pending",
          note: "Kicked off MDX content schema.",
          changedAt: daysFromNow(-10),
        },
        {
          status: "Submitted",
          note: "Sent staging preview of 4 flagship case studies.",
          changedAt: daysFromNow(-3),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pSaraswatiPortal._id,
      title: "Applicant Document Upload & Validation Portal",
      description:
        "Multi-step applicant form with PDF marksheet uploads and guardian declaration fields.",
      submissionDate: daysFromNow(-8),
      attachments: [
        {
          label: "UAT Staging Build",
          url: "https://saraswati-admissions-uat.vercel.app",
        },
      ],
      status: "Approved",
      statusHistory: [
        {
          status: "Submitted",
          note: "Uploaded test applicant walkthrough for admissions head.",
          changedAt: daysFromNow(-8),
        },
        {
          status: "Approved",
          note: "Approved with minor copy edits incorporated.",
          changedAt: daysFromNow(-6),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pSaraswatiPortal._id,
      title: "Counselor Review Queue & CSV Export",
      description:
        "Filterable counselor triage dashboard with batch-wise application status updates.",
      submissionDate: daysFromNow(-2),
      attachments: [
        {
          label: "Admin Queue Staging",
          url: "https://saraswati-admissions-uat.vercel.app/admin",
        },
      ],
      status: "Revision Required",
      statusHistory: [
        {
          status: "Submitted",
          note: "Delivered counselor triage table and CSV export.",
          changedAt: daysFromNow(-2),
        },
        {
          status: "Revision Required",
          note: "Registrar requested an additional stream-wise CSV column.",
          changedAt: daysFromNow(-1),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pMehta._id,
      title: "Production Showroom Lookbook & Handoff Guide",
      description:
        "Final deployed catalog application, SSL verification, and staff Loom training documentation.",
      submissionDate: daysFromNow(-16),
      attachments: [
        {
          label: "Live Production Site",
          url: "https://mehtajewelstudio.in",
        },
        {
          label: "Staff Training Loom",
          url: "https://loom.com/share/mehta-lookbook-handoff",
        },
      ],
      status: "Approved",
      statusHistory: [
        {
          status: "Submitted",
          note: "Completed production rollout and staff training recording.",
          changedAt: daysFromNow(-16),
        },
        {
          status: "Approved",
          note: "Final acceptance signed off by Vikram Mehta.",
          changedAt: daysFromNow(-14),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pNorthwindLoyalty._id,
      title: "Roastery Club Production Release",
      description:
        "Complete live subscription quiz flow, transactional emails, and admin export.",
      submissionDate: daysFromNow(-49),
      attachments: [
        {
          label: "Club Production Preview",
          url: "https://northwindcafe.in/club",
        },
      ],
      status: "Approved",
      statusHistory: [
        {
          status: "Submitted",
          note: "Delivered full UAT walkthrough.",
          changedAt: daysFromNow(-50),
        },
        {
          status: "Approved",
          note: "Launched seamlessly to mailing list.",
          changedAt: daysFromNow(-49),
        },
      ],
    },
    {
      userId: user._id,
      projectId: pOrbitLanding._id,
      title: "Waitlist Copy & Coach Directory Build",
      description:
        "Responsive teaser site with Indiranagar club hours and founding-member inquiry form.",
      submissionDate: daysFromNow(-1),
      attachments: [
        {
          label: "Vercel Staging Link",
          url: "https://orbit-waitlist-preview.vercel.app",
        },
      ],
      status: "Submitted",
      statusHistory: [
        {
          status: "Pending",
          note: "Scoped ahead of studio open house.",
          changedAt: daysFromNow(-7),
        },
        {
          status: "Submitted",
          note: "Shared staging link with Rohan for copy sign-off.",
          changedAt: daysFromNow(-1),
        },
      ],
    },
  ]);

  const activities = await Activity.insertMany([
    {
      userId: user._id,
      projectId: pNorthwind._id,
      type: "project_created",
      message:
        'Created project "Menu microsite & pre-order flow" (In Progress) with agreed fee ₹1,25,000.',
      createdAt: daysFromNow(-42),
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      type: "payment_added",
      message:
        'Recorded advance payment of ₹50,000 via UPI — "40% kickoff advance".',
      createdAt: daysFromNow(-40),
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      type: "deliverable_status",
      message:
        'Deliverable "Information Architecture & Menu Taxonomy Deck" marked "Approved" — "Ananya signed off on roast filters and storefront navigation."',
      createdAt: daysFromNow(-22),
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      type: "deliverable_status",
      message:
        'Deliverable "Responsive Checkout & Cart Drawer Prototype" marked "Revision Required" — "Client requested clearer store pickup vs courier fee breakdown on mobile."',
      createdAt: daysFromNow(-3),
    },
    {
      userId: user._id,
      projectId: pNorthwind._id,
      type: "comment",
      message:
        "Quick call with Ananya: shipping toggle copy approved; will push checkout contrast update tomorrow morning.",
      createdAt: daysFromNow(-1),
    },
    {
      userId: user._id,
      projectId: pKalpa._id,
      type: "payment_added",
      message:
        'Recorded other payment of ₹5,000 via UPI — "Webfont license & staging domain reimbursement".',
      createdAt: daysFromNow(-2),
    },
    {
      userId: user._id,
      projectId: pOrbit._id,
      type: "status_change",
      message: 'Project status changed from "In Progress" to "On Hold".',
      createdAt: daysFromNow(-5),
    },
  ]);

  console.log(
    `Seeded demo user (${demoEmail} / Freelance123!), ${clients.length} clients, ${projects.length} projects, ${tasks.length} tasks/milestones, ${deliverables.length} deliverables, ${payments.length} payments, and ${activities.length} activities.`
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
