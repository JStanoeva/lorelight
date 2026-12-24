export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

// Answers are plain text (no links) and must stay true to the README: update them together.
export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: "account",
    question: "Do I need an account to read lore?",
    answer:
      "No. Anyone can browse the Lore Catalog and open public entries, public Projects and creator profiles without an account. You only need one to write your own lore, appreciate entries and save them to a Constellation.",
  },
  {
    id: "sign-up",
    question: "What do I need to sign up?",
    answer:
      "A username, an email address and a password. Your username must be 3 to 30 characters long, use only the letters a–z and numbers, and not already be taken. It is saved in lowercase and can't be changed later. It also becomes your first display name, which you can change in Edit Profile at any time. The Register page lists every password rule and checks them as you type.",
  },
  {
    id: "privacy",
    question: "Is my lore private?",
    answer:
      "Until you choose to share it. New Projects and Lore Entries start private, so only you can see them. Every Project and every entry has its own public or private setting, which you can change whenever you edit it. Anyone else who opens a private entry's link sees a \"not found\" page.",
  },
  {
    id: "catalog",
    question: "Why isn't my public entry in the catalog?",
    answer:
      "An entry appears in the Lore Catalog only when both the entry and its Project are public. If the Project is private, every entry inside it stays hidden from everyone else, whatever its own setting. Make the Project public, and its public entries appear in the catalog.",
  },
  {
    id: "edit-delete",
    question: "Can I edit or delete my lore?",
    answer:
      "Yes, and only you can. You can edit your entries and Projects at any time, and move an entry to another of your Projects while editing it. Deleting an entry asks you to confirm first and also removes its appreciations and Constellation saves. When you delete a Project, you choose whether its lore is deleted with it or, if you have another Project, moved there first.",
  },
  {
    id: "constellation",
    question: "What's a Constellation?",
    answer:
      "Your Constellation is a personal board of public entries you've saved for inspiration. Save any public entry and remove it whenever you like; you'll find them all under My Constellation. Constellations are public, so anyone can see yours on your creator profile.",
  },
  {
    id: "private-saves",
    question: "What happens to saved entries that become private?",
    answer:
      "They're removed from every Constellation automatically, so no one is left with a broken card. This also happens when the entry's Project is made private. If an entry becomes public again, it can be saved again.",
  },
  {
    id: "profile",
    question: "What can other people see on my profile?",
    answer:
      "Your display name, @username and bio, your public Projects and lore, and your Constellation. Your private Projects and entries stay visible only to you. You can change your display name and bio at any time; your username stays the same.",
  },
  {
    id: "free",
    question: "Is Lorelight free?",
    answer: "Yes. Lorelight is free to use.",
  },
];
