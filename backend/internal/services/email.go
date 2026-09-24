package services

import (
	"fmt"

	"github.com/resend/resend-go/v2"
)

type EmailService struct {
	client         *resend.Client
	from           string
	frontendOrigin string
}

func NewEmailService(apiKey, from, frontendOrigin string) *EmailService {
	return &EmailService{
		client:         resend.NewClient(apiKey),
		from:           from,
		frontendOrigin: frontendOrigin,
	}
}

func buildLink(frontendOrigin, path, token string) string {
	return fmt.Sprintf("%s%s?token=%s", frontendOrigin, path, token)
}

func (e *EmailService) SendVerificationEmail(to, username, token string) error {
	link := buildLink(e.frontendOrigin, "/verify-email", token)
	_, err := e.client.Emails.Send(&resend.SendEmailRequest{
		From:    e.from,
		To:      []string{to},
		Subject: "Confirme ton adresse email",
		Html: fmt.Sprintf(
			`<p>Salut %s,</p><p>Confirme ton adresse email pour activer ton compte :</p>`+
				`<p><a href="%s">%s</a></p><p>Ce lien expire dans 24 heures.</p>`,
			username, link, link,
		),
		Text: fmt.Sprintf("Salut %s,\n\nConfirme ton adresse email : %s\n\nCe lien expire dans 24 heures.", username, link),
	})
	return err
}

func (e *EmailService) SendPasswordResetEmail(to, username, token string) error {
	link := buildLink(e.frontendOrigin, "/reset-password", token)
	_, err := e.client.Emails.Send(&resend.SendEmailRequest{
		From:    e.from,
		To:      []string{to},
		Subject: "Réinitialise ton mot de passe",
		Html: fmt.Sprintf(
			`<p>Salut %s,</p><p>Un mot de passe oublié ? Clique ci-dessous pour en choisir un nouveau :</p>`+
				`<p><a href="%s">%s</a></p><p>Ce lien expire dans 1 heure. Si tu n'es pas à l'origine de cette demande, ignore cet email.</p>`,
			username, link, link,
		),
		Text: fmt.Sprintf(
			"Salut %s,\n\nRéinitialise ton mot de passe : %s\n\nCe lien expire dans 1 heure. Si tu n'es pas à l'origine de cette demande, ignore cet email.",
			username, link,
		),
	})
	return err
}
