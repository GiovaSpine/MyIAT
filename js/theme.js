const currentPage = window.location.pathname;

const navLinks = document.querySelectorAll("header > nav > a");

navLinks.forEach(link => {
    // pathname of the URL of the link
    const linkPage = new URL(link.href).pathname;

    // If the current page ends with "/" it's implicitly index.php
    const normalizedCurrentPage =
        currentPage.endsWith("/")
            ? currentPage + "index.php"
            : currentPage;

    if (linkPage === normalizedCurrentPage) {
        link.classList.add("active");
    }
});